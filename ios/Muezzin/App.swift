import AVFAudio
import BackgroundTasks
import UIKit
import UserNotifications

@main
final class AppDelegate: UIResponder, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ app: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        // the adhan is heard with the side switch on silent while the app is open, and recitation goes on with the screen off
        try? AVAudioSession.sharedInstance().setCategory(.playback)
        BGTaskScheduler.shared.register(forTaskWithIdentifier: Plan.refresh, using: nil) { task in
            Plan.renewLater()
            Plan.arm { task.setTaskCompleted(success: true) }
        }
        return true
    }

    func application(_ app: UIApplication, configurationForConnecting session: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let c = UISceneConfiguration(name: nil, sessionRole: session.role)
        c.delegateClass = SceneDelegate.self
        return c
    }

    /// The open page shows and plays its own adhan, so no banner on top of it.
    func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification, withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) { done([]) }

    /// A tapped alert plays the whole recording inside the app.
    func userNotificationCenter(_ c: UNUserNotificationCenter, didReceive r: UNNotificationResponse, withCompletionHandler done: @escaping () -> Void) {
        if let at = r.notification.request.content.userInfo["at"] as? Double { PageController.shared.open(at) }
        done()
    }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let s = scene as? UIWindowScene else { return }
        let w = UIWindow(windowScene: s)
        w.rootViewController = PageController.shared
        w.makeKeyAndVisible()
        window = w
    }
    func sceneDidBecomeActive(_ scene: UIScene) { PageController.shared.report() }
    func sceneDidEnterBackground(_ scene: UIScene) { Plan.arm(); Plan.renewLater() }
}
