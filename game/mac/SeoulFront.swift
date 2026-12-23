import Cocoa
import WebKit

@main
@MainActor
final class SeoulFront: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    private let title = "서울 전선 이상 없다"
    private let check = CommandLine.arguments.contains("--check-launch")
    private var window: NSWindow?
    private var game: WKWebView?
    private var entry: URL?

    static func main() {
        let app = NSApplication.shared
        let host = SeoulFront()
        app.delegate = host
        app.setActivationPolicy(host.check ? .prohibited : .regular)
        withExtendedLifetime(host) { app.run() }
    }

    private func menu() -> NSMenu {
        let bar = NSMenu()
        let application = NSMenu(title: title)
        application.addItem(withTitle: "가리기", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        application.addItem(.separator())
        application.addItem(withTitle: "종료", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        let appItem = NSMenuItem()
        appItem.submenu = application
        bar.addItem(appItem)
        let view = NSMenu(title: "화면")
        let full = view.addItem(withTitle: "전체 화면 전환", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f")
        full.keyEquivalentModifierMask = [.control, .command]
        view.addItem(withTitle: "최소화", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        view.addItem(withTitle: "닫기", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        let viewItem = NSMenuItem()
        viewItem.submenu = view
        bar.addItem(viewItem)
        return bar
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        guard let file = Bundle.main.url(forResource: "index", withExtension: "html") else {
            fail("게임 파일을 찾을 수 없어.")
            return
        }
        entry = file.standardizedFileURL
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        if check {
            config.userContentController.add(self, name: "seoulFrontDidStart")
            DispatchQueue.main.asyncAfter(deadline: .now() + 25) { [weak self] in
                self?.fail("실행 준비 시간 초과")
            }
        }
        let frame = NSRect(x: 0, y: 0, width: 1344, height: 801)
        let web = WKWebView(frame: frame, configuration: config)
        web.navigationDelegate = self
        web.allowsBackForwardNavigationGestures = false
        game = web
        if !check {
            NSApp.mainMenu = menu()
            let w = NSWindow(contentRect: frame, styleMask: [.titled, .closable, .miniaturizable, .resizable],
                             backing: .buffered, defer: false)
            w.title = title + " — 잠들지 않는 서울"
            w.isReleasedWhenClosed = false
            w.minSize = NSSize(width: 940, height: 580)
            w.collectionBehavior = .fullScreenPrimary
            w.contentView = web
            if let screen = NSScreen.main {
                w.setFrame(w.constrainFrameRect(w.frame, to: screen), display: false)
            }
            w.center()
            w.makeKeyAndOrderFront(nil)
            w.makeFirstResponder(web)
            window = w
            NSApp.activate(ignoringOtherApps: true)
        }
        web.loadFileURL(file, allowingReadAccessTo: file)
    }

    private func fail(_ message: String) {
        if check {
            FileHandle.standardError.write(Data((message + "\n").utf8))
            exit(1)
        }
        let alert = NSAlert()
        alert.messageText = title
        alert.informativeText = message
        alert.runModal()
        NSApp.terminate(nil)
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard check, message.frameInfo.isMainFrame, message.name == "seoulFrontDidStart",
              let value = message.body as? String, value == "pilot" else { return }
        print("WKWebView ready — bundled images, sprites and command screen loaded")
        exit(0)
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if url.isFileURL && url.standardizedFileURL == entry {
            decisionHandler(.allow)
            return
        }
        if action.navigationType == .linkActivated && url.scheme == "https" {
            NSWorkspace.shared.open(url)
        }
        decisionHandler(.cancel)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        fail(error.localizedDescription)
    }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        fail(error.localizedDescription)
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        fail("게임 화면이 종료됐어. 앱을 다시 열어 줘.")
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
}
