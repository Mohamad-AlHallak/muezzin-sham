import BackgroundTasks
import Foundation
import UserNotifications
import os

/// The programme the page worked out: [time, kind, words] for the next 400 days.
/// iPhone holds at most 64 waiting alerts, so the nearest are set, and topped up each time the app opens or iOS wakes it.
enum Plan {
    static let refresh = "io.github.mohamadalhallak.muezzinsham.refresh"
    static let log = Logger(subsystem: "muezzin", category: "plan")
    private static let queue = DispatchQueue(label: "plan")
    private static let file = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("plan.json")

    struct Kind: Decodable { let t: String; let i: String; let call: Bool }
    struct Words: Decodable { let q: String; let s: String? }
    struct Renew: Decodable { let t: String }
    struct Programme: Decodable { let sound: Bool; let kinds: [Kind]; let words: [Words]; let ev: [[Double]]; let renew: Renew }

    static func save(_ json: String) {
        queue.async {
            let data = Data(json.utf8)
            guard (try? JSONDecoder().decode(Programme.self, from: data)) != nil else { log.error("plan not understood"); return }
            try? FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
            // readable while the phone is locked, so iOS can wake the app to top up
            try? data.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            set {}
        }
    }

    static func arm(_ done: @escaping () -> Void = {}) { queue.async { set(done) } }

    private static func set(_ done: @escaping () -> Void) {
        guard let d = try? Data(contentsOf: file), let p = try? JSONDecoder().decode(Programme.self, from: d) else { done(); return }
        let now = Date().timeIntervalSince1970 * 1000
        let ahead = p.ev.filter { $0[0] > now + 500 }
        let calls = Array(ahead.filter { p.kinds[Int($0[1])].call }.prefix(40)), end = calls.last?[0] ?? 0
        let others = ahead.filter { !p.kinds[Int($0[1])].call && $0[0] < end }.prefix(22)
        let center = UNUserNotificationCenter.current()
        center.removeAllPendingNotificationRequests()
        for e in calls + others {
            let k = p.kinds[Int(e[1])], w = p.words[Int(e[2])], c = UNMutableNotificationContent()
            c.title = k.t
            c.body = [w.q, w.s ?? ""].filter { !$0.isEmpty }.joined(separator: "\n")
            if p.sound { c.sound = UNNotificationSound(named: UNNotificationSoundName(k.i + ".caf")) }
            c.userInfo = ["at": e[0]]
            add(c, e[0])
        }
        if end > 0 { let c = UNMutableNotificationContent(); c.title = p.renew.t; add(c, end + 60000) }
        log.notice("armed \(calls.count) adhans and \(others.count) reminders until \(Date(timeIntervalSince1970: end / 1000), privacy: .public)")
        done()
    }

    private static func add(_ c: UNNotificationContent, _ at: Double) {
        var utc = Calendar(identifier: .gregorian)
        utc.timeZone = TimeZone(secondsFromGMT: 0)!
        var parts = utc.dateComponents([.year, .month, .day, .hour, .minute, .second], from: Date(timeIntervalSince1970: at / 1000))
        parts.timeZone = utc.timeZone
        let r = UNNotificationRequest(identifier: "at-\(Int(at))", content: c, trigger: UNCalendarNotificationTrigger(dateMatching: parts, repeats: false))
        UNUserNotificationCenter.current().add(r) { if let x = $0 { log.error("alert not set: \(x.localizedDescription, privacy: .public)") } }
    }

    static func renewLater() {
        let r = BGAppRefreshTaskRequest(identifier: refresh)
        r.earliestBeginDate = Date(timeIntervalSinceNow: 12 * 3600)
        try? BGTaskScheduler.shared.submit(r)
    }
}
