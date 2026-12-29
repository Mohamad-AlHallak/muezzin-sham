import UIKit
import UserNotifications
import WebKit

/// Shows the site from the copy inside the app.
final class PageController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    static let shared = PageController()
    private var web: WKWebView!
    private var ready = false, tapped: Double?

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(named: "Navy")
        let c = WKWebViewConfiguration()
        c.allowsInlineMediaPlayback = true
        c.mediaTypesRequiringUserActionForPlayback = []
        c.setURLSchemeHandler(SiteFiles(), forURLScheme: SiteFiles.scheme)
        c.userContentController.addUserScript(WKUserScript(source: "window.MZ={os:'ios'}", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        c.userContentController.add(self, name: "muezzin")
        #if DEBUG
        c.userContentController.addUserScript(WKUserScript(source: """
        (()=>{const log=t=>webkit.messageHandlers.muezzin.postMessage({cmd:'log',arg:String(t)});for(const n of ['touchend','click'])addEventListener(n,e=>log(n+' '+e.target.tagName+'#'+e.target.id),true);addEventListener('error',e=>log('error '+e.message));addEventListener('unhandledrejection',e=>log('rejected '+e.reason));
        const p=HTMLMediaElement.prototype,play=p.play;p.play=function(){const r=play.call(this),s=(this.src||'').slice(-28);r.then(()=>log('play ok '+s),e=>log('play '+e.name+' '+s));return r}})()
        """, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        #endif
        web = WKWebView(frame: .zero, configuration: c)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.isOpaque = false
        web.backgroundColor = UIColor(named: "Navy")
        web.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web)
        let g = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([web.topAnchor.constraint(equalTo: g.topAnchor), web.leadingAnchor.constraint(equalTo: g.leadingAnchor), web.trailingAnchor.constraint(equalTo: g.trailingAnchor), web.bottomAnchor.constraint(equalTo: g.bottomAnchor)])
        load()
    }

    private func load() { ready = false; web.load(URLRequest(url: URL(string: "\(SiteFiles.scheme)://app/index.html")!)) }

    private func page(_ js: String) { web?.evaluateJavaScript("window.muezzinPhone&&muezzinPhone.\(js);0") { _, e in if let e { Plan.log.error("page: \(e.localizedDescription, privacy: .public)") } } }

    func open(_ at: Double) { if ready { page("opened(\(Int(at)))") } else { tapped = at } }

    func report() {
        UNUserNotificationCenter.current().getNotificationSettings { s in
            let on = s.authorizationStatus == .authorized || s.authorizationStatus == .provisional
            DispatchQueue.main.async { if self.ready { self.page("state({notif:\(on)})") } }
        }
    }

    // MARK: messages from the page

    func userContentController(_ u: WKUserContentController, didReceive m: WKScriptMessage) {
        // embedded pages such as YouTube must not reach the app
        guard m.frameInfo.isMainFrame, m.frameInfo.securityOrigin.protocol == SiteFiles.scheme, let b = m.body as? [String: String], let cmd = b["cmd"] else { return }
        switch cmd {
        case "ready":
            ready = true
            report()
            if let at = tapped { tapped = nil; open(at) }
        case "plan": Plan.save(b["arg"] ?? "")
        case "ask": ask()
        #if DEBUG
        case "log": Plan.log.notice("page \(b["arg"] ?? "", privacy: .public)")
        #endif
        default: break
        }
    }

    private func ask() {
        let center = UNUserNotificationCenter.current()
        center.getNotificationSettings { s in
            if s.authorizationStatus == .notDetermined {
                center.requestAuthorization(options: [.alert, .sound]) { _, _ in
                    Plan.arm()
                    self.report()
                    #if DEBUG
                    DispatchQueue.main.async { self.soon() }
                    #endif
                }
            } else if s.authorizationStatus == .denied {
                DispatchQueue.main.async { if let u = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(u) } }
            } else { self.report() }
        }
    }

    #if DEBUG
    /// Only for the automatic test: moves the next prayer to about a minute from now.
    private func soon() {
        guard ProcessInfo.processInfo.environment["MZ_SOON"] != nil else { return }
        web.evaluateJavaScript("(()=>{const m=muezzin,n=Date.now(),u=m.nextPrayer(n);m.S.adj[u.k]-=Math.round((u.at-n-75e3)/6e4);m.reload();m.save()})();0")
    }
    #endif

    // MARK: links and crashes

    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard a.targetFrame?.isMainFrame != false, let u = a.request.url, u.scheme != SiteFiles.scheme else { return decisionHandler(.allow) }
        if u.scheme == "https" || u.scheme == "http" { UIApplication.shared.open(u) }
        decisionHandler(.cancel)
    }
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let u = a.request.url, u.scheme == "https" || u.scheme == "http" { UIApplication.shared.open(u) }
        return nil
    }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { load() }
}

/// Serves the site's files to the page, in pieces when a player asks for them.
final class SiteFiles: NSObject, WKURLSchemeHandler {
    static let scheme = "muezzin"
    private let root = Bundle.main.resourceURL!.appendingPathComponent("site").standardizedFileURL
    private let types = ["html": "text/html; charset=utf-8", "css": "text/css; charset=utf-8", "js": "text/javascript; charset=utf-8", "json": "application/json; charset=utf-8", "mp3": "audio/mpeg", "png": "image/png", "svg": "image/svg+xml", "woff2": "font/woff2"]

    func webView(_ w: WKWebView, start t: WKURLSchemeTask) {
        guard let url = t.request.url else { return }
        let f = root.appendingPathComponent(url.path).standardizedFileURL
        guard f.path.hasPrefix(root.path + "/"), let h = try? FileHandle(forReadingFrom: f), let n = try? h.seekToEnd() else {
            t.didReceive(HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: nil)!); t.didFinish(); return
        }
        defer { try? h.close() }
        var from: UInt64 = 0, to = n > 0 ? n - 1 : 0, status = 200
        var head = ["Content-Type": types[f.pathExtension] ?? "application/octet-stream", "Accept-Ranges": "bytes", "Cache-Control": "no-cache"]
        if let r = t.request.value(forHTTPHeaderField: "Range"), r.hasPrefix("bytes=") {
            let x = r.dropFirst(6).split(separator: "-", maxSplits: 1, omittingEmptySubsequences: false)
            if let a = x.first.flatMap({ UInt64($0) }) { from = a; if x.count > 1, let b = UInt64(x[1]) { to = min(to, b) } } else if x.count > 1, let b = UInt64(x[1]) { from = n > b ? n - b : 0 }
            guard from <= to, from < n else { t.didReceive(HTTPURLResponse(url: url, statusCode: 416, httpVersion: "HTTP/1.1", headerFields: ["Content-Range": "bytes */\(n)"])!); t.didFinish(); return }
            status = 206
            head["Content-Range"] = "bytes \(from)-\(to)/\(n)"
        }
        try? h.seek(toOffset: from)
        let d = (try? h.read(upToCount: Int(n == 0 ? 0 : to - from + 1))) ?? Data()
        head["Content-Length"] = String(d.count)
        t.didReceive(HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: head)!)
        t.didReceive(d)
        t.didFinish()
    }
    func webView(_ w: WKWebView, stop t: WKURLSchemeTask) {}
}
