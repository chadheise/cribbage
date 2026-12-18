import ExpoModulesCore
import ObjectiveC
import UIKit

/**
 Stops the screen turning with the device on iOS 26 and later.

 From iOS 27 the supported orientations (and so expo-screen-orientation's lock and
 `requireFullScreen`) are only a preference, and an iPad turns the app anyway. The system does
 honour `prefersInterfaceOrientationLocked`, which holds whichever orientation is showing while
 the app fills the screen. expo-screen-orientation doesn't expose it, so it is added here to the
 app's own view controllers. The lock waits until the app fills the screen in landscape.
 */
public class OrientationLockSubscriber: ExpoAppDelegateSubscriber {
  private var observers: [NSObjectProtocol] = []
  private var geometry: [ObjectIdentifier: NSKeyValueObservation] = [:]
  private var patched: Set<ObjectIdentifier> = []

  public func subscriberDidRegister() {
    guard #available(iOS 26.0, *) else { return }
    let center = NotificationCenter.default
    observers.append(center.addObserver(forName: UIScene.didActivateNotification, object: nil, queue: .main) { [weak self] note in
      guard let scene = note.object as? UIWindowScene else { return }
      MainActor.assumeIsolated { self?.watch(scene) }
    })
    // Leaving the letterbox needn't change the scene's own geometry, so also check once a
    // turn of the device has finished animating.
    observers.append(center.addObserver(forName: UIDevice.orientationDidChangeNotification, object: nil, queue: .main) { [weak self] _ in
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) {
        for case let scene as UIWindowScene in UIApplication.shared.connectedScenes { self?.refresh(scene) }
      }
    })
  }

  @available(iOS 26.0, *)
  @MainActor
  private func watch(_ scene: UIWindowScene) {
    for window in scene.windows {
      if let root = window.rootViewController { addLock(to: type(of: root)) }
    }
    // The settings sheet is presented by React Native's own controller.
    for name in ["RCTFabricModalHostViewController", "RCTModalHostViewController"] {
      if let modal = NSClassFromString(name) { addLock(to: modal) }
    }
    refresh(scene)
    // Lock as soon as the scene first reaches landscape.
    geometry[ObjectIdentifier(scene)] = scene.observe(\.effectiveGeometry) { [weak self] scene, _ in
      DispatchQueue.main.async { self?.refresh(scene) }
    }
  }

  @available(iOS 26.0, *)
  @MainActor
  private func refresh(_ scene: UIWindowScene) {
    for window in scene.windows {
      var controller = window.rootViewController
      while let current = controller {
        current.setNeedsUpdateOfPrefersInterfaceOrientationLocked()
        controller = current.presentedViewController
      }
    }
  }

  /// Whether a landscape app has the whole screen. iOS 26 letterboxes it on an iPad held upright
  /// but still reports full-screen geometry, so go by how the iPad is being held.
  @MainActor
  private static var fillsScreen: Bool {
    if #available(iOS 27.0, *) { return true }
    return UIDevice.current.userInterfaceIdiom != .pad || UIDevice.current.orientation.isLandscape
  }

  /// Overrides `prefersInterfaceOrientationLocked` on one class, leaving UIKit's default alone.
  @available(iOS 26.0, *)
  @MainActor
  private func addLock(to controller: AnyClass) {
    guard patched.insert(ObjectIdentifier(controller)).inserted else { return }
    let selector = #selector(getter: UIViewController.prefersInterfaceOrientationLocked)
    guard let original = class_getInstanceMethod(UIViewController.self, selector) else { return }
    let prefersLocked: @convention(block) (UIViewController) -> Bool = { controller in
      let window = controller.viewIfLoaded?.window ?? controller.presentingViewController?.viewIfLoaded?.window
      guard let scene = window?.windowScene else { return false }
      let geometry = scene.effectiveGeometry
      return geometry.interfaceOrientation.isLandscape && (geometry.isInterfaceOrientationLocked || Self.fillsScreen)
    }
    class_addMethod(controller, selector, imp_implementationWithBlock(prefersLocked), method_getTypeEncoding(original))
  }
}
