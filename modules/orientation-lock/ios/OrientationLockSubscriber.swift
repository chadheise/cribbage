import ExpoModulesCore
import ObjectiveC
import UIKit

/**
 Stops the screen turning with the device on iOS 26 and later.

 The supported orientations (and so expo-screen-orientation's lock) are only a preference on an
 iPad, and from iOS 27 on a phone too, so the system turns the app anyway. It does honour
 `prefersInterfaceOrientationLocked`, which holds whichever orientation is showing while the app
 fills the screen. expo-screen-orientation doesn't expose it, so it is added here to the app's
 own view controllers. The lock waits until the screen is the way it should be: landscape on an
 iPad, portrait on a phone.

 Leave `ios.requireFullScreen` off. With it, iOS 27 draws a landscape app sideways on an iPad
 held upright, while the keyboard stays upright.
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
    // Lock as soon as the scene first reaches the right orientation.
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

  @MainActor
  private static var isPad: Bool { UIDevice.current.userInterfaceIdiom == .pad }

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
      let orientation = scene.effectiveGeometry.interfaceOrientation
      return Self.isPad ? orientation.isLandscape : orientation.isPortrait
    }
    class_addMethod(controller, selector, imp_implementationWithBlock(prefersLocked), method_getTypeEncoding(original))
  }
}
