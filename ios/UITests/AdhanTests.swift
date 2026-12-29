import XCTest

final class AdhanTests: XCTestCase {
    private func shot(_ n: String) { let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = n; a.lifetime = .keepAlways; add(a) }

    /// Opens the app for the first time, leaves it, waits for the adhan alert, and taps it.
    func testAdhanArrivesAndPlays() {
        let app = XCUIApplication(), phone = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        app.launchEnvironment["MZ_SOON"] = "1"
        app.launch()
        let close = app.webViews.buttons["إغلاق"].firstMatch
        XCTAssertTrue(close.waitForExistence(timeout: 40), "city list")
        shot("1-first-open")
        close.tap()
        let allow = phone.buttons["Allow"].firstMatch
        XCTAssertTrue(allow.waitForExistence(timeout: 20), "permission question")
        allow.tap()
        sleep(3)
        shot("2-home")
        XCUIDevice.shared.press(.home)
        let alert = phone.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", "حان الآن")).firstMatch
        XCTAssertTrue(alert.waitForExistence(timeout: 140), "adhan alert")
        shot("3-alert")
        alert.tap()
        XCTAssertTrue(app.wait(for: .runningForeground, timeout: 10))
        let playing = app.webViews.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", "يُسمع الآن")).firstMatch
        XCTAssertTrue(playing.waitForExistence(timeout: 15), "adhan playing in the app")
        sleep(5)
        shot("4-playing")
        XCTAssertTrue(playing.exists, "still playing")
    }
}
