import ExpoModulesCore
import UIKit

/**
 Chooses the home screen icon. The main icon follows the system's light, dark and tinted
 appearance; the alternates, added by plugins/with-alternate-icons.js, keep to one look.
 */
public class AppIconModule: Module {
  public func definition() -> ModuleDefinition {
    Name("AppIcon")

    AsyncFunction("supported") { () -> Bool in
      UIApplication.shared.supportsAlternateIcons
    }.runOnQueue(.main)

    /// The current alternate icon's name, or nil for the main icon.
    AsyncFunction("get") { () -> String? in
      UIApplication.shared.alternateIconName
    }.runOnQueue(.main)

    /// Pass nil for the main icon. iOS tells the user the icon changed.
    AsyncFunction("set") { (name: String?, promise: Promise) in
      UIApplication.shared.setAlternateIconName(name) { error in
        if let error {
          promise.reject(error)
        } else {
          promise.resolve(nil)
        }
      }
    }.runOnQueue(.main)
  }
}
