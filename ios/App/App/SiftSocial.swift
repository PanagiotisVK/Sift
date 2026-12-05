import Foundation
import UIKit
import Capacitor
import UserNotifications
import StoreKit

// Push notifications and "siftmusic://" links, for the friends side of Sift (1.1).
//
// Both can arrive before the web page is listening: a notification tapped while the
// app was closed, or a link that launched it. SiftInbox is created at launch, holds
// those until the plugin loads, and the plugin hands them to the page with
// retainUntilConsumed, so they wait until the page adds its listener.

extension Notification.Name {
    static let siftPushToken = Notification.Name("SiftPushToken")
    static let siftPushError = Notification.Name("SiftPushError")
}

final class SiftInbox: NSObject, UNUserNotificationCenterDelegate {
    static let shared = SiftInbox()
    weak var plugin: SiftSocialPlugin?
    var pending: [(String, [String: Any])] = []

    func deliver(_ event: String, _ data: [String: Any]) {
        if let p = plugin { p.notifyListeners(event, data: data, retainUntilConsumed: true) }
        else { pending.append((event, data)) }
    }

    // A notification arrives while Sift is open: show it as a banner (tapping it opens
    // the deck like any other) and tell the page to refresh the Friends tab.
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
        plugin?.notifyListeners("pushReceived", data: [:])
        done([.banner, .list, .sound])
    }

    // The person tapped a notification: pass its data (type, deck, send) to the page.
    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                withCompletionHandler done: @escaping () -> Void) {
        var data: [String: Any] = [:]
        for (k, v) in response.notification.request.content.userInfo {
            if let k = k as? String, k != "aps", let s = v as? String { data[k] = s }
        }
        deliver("pushTap", data)
        done()
    }

    func open(_ url: URL) {
        guard url.scheme?.lowercased() == "siftmusic" else { return }
        deliver("openUrl", ["url": url.absoluteString])
    }
}

@objc(SiftSocialPlugin)
public class SiftSocialPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SiftSocialPlugin"
    public let jsName = "SiftSocial"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "pushStatus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pushRegister", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openSettings", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestReview", returnType: CAPPluginReturnPromise)
    ]

    private var tokenCall: CAPPluginCall?

    override public func load() {
        SiftInbox.shared.plugin = self
        let waiting = SiftInbox.shared.pending
        SiftInbox.shared.pending = []
        for (event, data) in waiting { notifyListeners(event, data: data, retainUntilConsumed: true) }
        NotificationCenter.default.addObserver(self, selector: #selector(gotToken(_:)), name: .siftPushToken, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(gotError(_:)), name: .siftPushError, object: nil)
    }

    // "granted", "denied" or "prompt" (not asked yet).
    @objc func pushStatus(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().getNotificationSettings { s in
            switch s.authorizationStatus {
            case .authorized, .provisional, .ephemeral: call.resolve(["status": "granted"])
            case .denied: call.resolve(["status": "denied"])
            default: call.resolve(["status": "prompt"])
            }
        }
    }

    // Shows iOS's permission prompt the first time; after that it just fetches the
    // device token again. Resolves { token, env } or rejects with DENIED.
    @objc func pushRegister(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { granted, _ in
            guard granted else { call.reject("Notifications are off.", "DENIED"); return }
            DispatchQueue.main.async {
                self.tokenCall?.reject("Replaced by a newer request.", "REPLACED")
                self.tokenCall = call
                UIApplication.shared.registerForRemoteNotifications()
            }
        }
    }

    // Sift's page in iPhone Settings (Notifications is one tap in), for someone who
    // said no in iOS's prompt and changed their mind.
    @objc func openSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
            call.resolve()
        }
    }

    // Asks iOS to show its own "rate this app" sheet. It lives in this plugin
    // only so that no new file has to be added to the Xcode project. iOS decides
    // whether the sheet appears: at most three times a year, and never for someone who
    // switched rating requests off. So this resolves either way, and the page cannot
    // tell which happened. App Review Guideline 5.6.1 requires this API and disallows a
    // home-made prompt; the page decides only WHEN to ask (maybeAskReview in index.html).
    // requestReview(in:) is deprecated from iOS 18 in favour of a StoreKit 2 call that
    // needs iOS 16; the build still targets earlier, so the warning is expected.
    @objc func requestReview(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let scene = UIApplication.shared.connectedScenes
                .first(where: { $0.activationState == .foregroundActive }) as? UIWindowScene
            if let scene = scene { SKStoreReviewController.requestReview(in: scene) }
            call.resolve()
        }
    }

    @objc private func gotToken(_ n: Notification) {
        guard let token = n.object as? String, let call = tokenCall else { return }
        tokenCall = nil
        #if DEBUG
        call.resolve(["token": token, "env": "sandbox"])
        #else
        call.resolve(["token": token, "env": "production"])
        #endif
    }

    @objc private func gotError(_ n: Notification) {
        guard let call = tokenCall else { return }
        tokenCall = nil
        call.reject((n.object as? String) ?? "Couldn't register for notifications.", "REGISTER_FAILED")
    }
}
