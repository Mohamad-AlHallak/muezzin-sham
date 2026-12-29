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
        XCTAssertTrue(close.waitForNonExistence(timeout: 5), "one tap closes the list")
        let allow = phone.buttons["Allow"].firstMatch
        XCTAssertTrue(allow.waitForExistence(timeout: 20), "permission question")
        allow.tap()
        sleep(3)
        shot("2-home")
        XCTAssertTrue(app.webViews.buttons["الصوت شغّال"].firstMatch.exists, "sound is on")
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
        let stop = app.webViews.buttons["إيقاف"].firstMatch
        XCTAssertTrue(stop.exists, "stop button")
        stop.tap()
        XCTAssertTrue(playing.waitForNonExistence(timeout: 8), "stop button stops it")
    }

    /// The website itself in Safari on the iPhone, from a copy served by the Mac.
    func testWebsiteInSafari() {
        let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari"), page = URL(string: "http://localhost:8791/")!
        XCUIDevice.shared.system.open(page)
        XCTAssertTrue(safari.wait(for: .runningForeground, timeout: 20))
        let off = safari.webViews.buttons["الصوت مكتوم"].firstMatch, on = safari.webViews.buttons["الصوت شغّال"].firstMatch, ask = safari.webViews.buttons["اضغط لتشغيل الصوت"].firstMatch
        XCTAssertTrue(off.waitForExistence(timeout: 40), "page opened")
        shot("5-safari")
        safari.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.42)).tap() // closes Safari's own tips bubble
        sleep(2)
        off.tap()
        XCTAssertTrue(on.waitForExistence(timeout: 8), "one tap turns the sound on")
        shot("6-safari-sound")
        XCUIDevice.shared.system.open(page)
        sleep(6)
        shot("7-safari-again")
        if ask.exists {
            let count = safari.webViews.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", "بعد")).firstMatch
            count.tap()
            XCTAssertTrue(on.waitForExistence(timeout: 8), "touching the page starts the sound")
        }
        XCTAssertTrue(on.exists)
    }
}
