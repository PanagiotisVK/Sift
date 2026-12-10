// DRAFT. Written on Windows on 9 Dec 2026 and never compiled. It is kept outside
// ios/App/App on purpose so it cannot end up in a build by accident.
//
// What it is: the till for Sift Pro. index.html already talks to a plugin called
// "SiftStore" (see `nativeStore()` in the Pro module) and expects exactly this:
//
//   products()            -> { products: [{ id, price }] }      price as the App Store shows it
//   purchase({ id })      -> { active: true, until: <ms>, plan: <id> }
//                          | { cancelled: true }                 they closed Apple's sheet
//                          | { pending: true }                   Ask to Buy, waiting for approval
//   restore()             -> { active, until, plan } | { active: false }
//   status()              -> { active, until, plan } | { active: false }
//
// To switch it on, on the Mac, in this order:
//   1. App Store Connect: create the subscription group and the two products
//      (com.pvk.sift.pro.yearly, com.pvk.sift.pro.monthly; the ids must match PLANS in
//      index.html), fill in prices, and add a StoreKit configuration file to test with.
//   2. Xcode: drag this file into ios/App/App (tick the App target), add the In-App
//      Purchase capability, build, and fix whatever the compiler says.
//   3. MainViewController.swift: bridge?.registerPluginInstance(SiftStorePlugin())
//   4. Test in the simulator with the StoreKit configuration, then on a phone with a
//      sandbox Apple ID: buy, cancel, restore, let it lapse.
//   5. Only then set LIVE = true in the Pro module, and re-read guidelines 3.1.2 and
//      4.5.2 before submitting. Reading an Apple Music library must stay free.
//
// StoreKit 2 (iOS 15+). The app target is iOS 15.6, so no older path is needed.

import Foundation
import Capacitor
import StoreKit

@objc(SiftStorePlugin)
public class SiftStorePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SiftStorePlugin"
    public let jsName = "SiftStore"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "products", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise)
    ]

    // Must match PLANS in index.html.
    private let productIds = ["com.pvk.sift.pro.yearly", "com.pvk.sift.pro.monthly"]

    // Renewals, refunds and purchases approved later (Ask to Buy) arrive here while the
    // app is open. They are finished so Apple stops redelivering them; the web side
    // learns the result the next time it calls status(), which it does whenever the
    // app comes back to the front.
    private var updates: Task<Void, Never>?

    public override func load() {
        updates = Task.detached {
            for await result in Transaction.updates {
                if case .verified(let transaction) = result {
                    await transaction.finish()
                }
            }
        }
    }

    deinit { updates?.cancel() }

    @objc func products(_ call: CAPPluginCall) {
        Task {
            do {
                let found = try await Product.products(for: productIds)
                call.resolve(["products": found.map { ["id": $0.id, "price": $0.displayPrice] }])
            } catch {
                call.reject(error.localizedDescription, "PRODUCTS_FAILED", error)
            }
        }
    }

    @objc func purchase(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), productIds.contains(id) else {
            call.reject("Unknown product.", "NO_PRODUCT")
            return
        }
        Task {
            do {
                guard let product = try await Product.products(for: [id]).first else {
                    call.reject("The App Store doesn't have that product.", "NO_PRODUCT")
                    return
                }
                switch try await product.purchase() {
                case .success(let verification):
                    // Unverified = the receipt did not pass Apple's signature check.
                    // Nothing is unlocked on the strength of one.
                    guard case .verified(let transaction) = verification else {
                        call.reject("The purchase could not be verified.", "UNVERIFIED")
                        return
                    }
                    await transaction.finish()
                    call.resolve(await self.entitlement())
                case .userCancelled:
                    call.resolve(["cancelled": true])
                case .pending:
                    call.resolve(["pending": true])
                @unknown default:
                    call.resolve(["cancelled": true])
                }
            } catch {
                call.reject(error.localizedDescription, "PURCHASE_FAILED", error)
            }
        }
    }

    // Apple asks that Restore be a button the person taps: AppStore.sync() can show a
    // sign-in sheet, so it is never called on its own.
    @objc func restore(_ call: CAPPluginCall) {
        Task {
            do {
                try await AppStore.sync()
                call.resolve(await self.entitlement())
            } catch {
                call.reject(error.localizedDescription, "RESTORE_FAILED", error)
            }
        }
    }

    @objc func status(_ call: CAPPluginCall) {
        Task { call.resolve(await self.entitlement()) }
    }

    // The newest verified, unrevoked Sift Pro subscription this Apple ID holds.
    // `until` is milliseconds since 1970, which is what the web side compares to.
    private func entitlement() async -> [String: Any] {
        var best: Transaction?
        for await result in Transaction.currentEntitlements {
            guard case .verified(let t) = result,
                  productIds.contains(t.productID),
                  t.revocationDate == nil,
                  let expires = t.expirationDate else { continue }
            if best == nil || expires > (best?.expirationDate ?? .distantPast) { best = t }
        }
        guard let t = best, let expires = t.expirationDate, expires > Date() else {
            return ["active": false]
        }
        return ["active": true, "until": Int(expires.timeIntervalSince1970 * 1000), "plan": t.productID]
    }
}
