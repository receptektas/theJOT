// Run with xcrun swift. This uses the system WebKit extension engine, not Safari's profile.
import Foundation
import WebKit

struct Failure: Error, CustomStringConvertible {
    var description: String
    init(_ message: String) { description = message }
}

@MainActor
func verify() async throws {
    let path = CommandLine.arguments.dropFirst().first ?? "build/safari/extension"
    let folder = URL(fileURLWithPath: path, isDirectory: true).absoluteURL
    let web = try await WKWebExtension(resourceBaseURL: folder)
    guard web.displayName == "theJOT!", web.errors.isEmpty else {
        throw Failure("Extension metadata: \(web.errors)")
    }
    let config = WKWebExtensionController.Configuration.nonPersistent()
    config.defaultWebsiteDataStore = .nonPersistent()
    let pageConfig = WKWebViewConfiguration()
    pageConfig.websiteDataStore = config.defaultWebsiteDataStore
    config.webViewConfiguration = pageConfig
    let controller = WKWebExtensionController(configuration: config)
    let context = WKWebExtensionContext(for: web)
    context.hasAccessToPrivateData = true // Only the empty in-memory data store above.
    for permission in web.requestedPermissions {
        context.setPermissionStatus(.grantedExplicitly, for: permission)
    }
    try controller.load(context)
    defer { try? controller.unload(context) }
    try await context.loadBackgroundContent()
    guard let settings = context.webViewConfiguration else { throw Failure("No extension view") }
    let view = WKWebView(frame: CGRect(x: 0, y: 0, width: 1250, height: 800), configuration: settings)
    func check(_ label: String, _ script: String, retry: Bool = false) async throws {
        for _ in 0..<(retry ? 60 : 1) {
            if retry { try await Task.sleep(for: .milliseconds(200)) }
            if try await view.callAsyncJavaScript(script, in: nil, contentWorld: .page) as? Bool == true {
                print("PASS", label)
                return
            }
        }
        throw Failure("\(label) failed. \(context.errors)")
    }
    func open(_ name: String) async throws {
        view.load(URLRequest(url: context.baseURL.appendingPathComponent(name)))
        try await check(name, "return location.pathname === '/\(name)' && document.readyState === 'complete' && !!globalThis.Cizi", retry: true)
    }

    try await open("library.html")
    try await check("Empty profile and background messages", """
        if ((await Cizi.store.all()).length) return false;
        const row = await Cizi.request('create', { text:'phototaxis', note:'ışığa yönelme', color:'yellow' });
        return row.source === 'manual' && row.color === 'yellow';
        """)
    try await check("Library redraw", "return document.querySelector('.card')?.textContent.includes('ışığa yönelme')", retry: true)
    try await check("Backup restore and duplicate prevention", """
        const marks = await Cizi.store.all(), backup = {format:'cizi-1', marks};
        await Cizi.request('remove',marks[0]);
        return await Cizi.request('restore',{backup}) === 1 && await Cizi.request('restore',{backup}) === 0;
        """)
    try await check("Settings", """
        await browser.storage.local.set({language:'tr',theme:'dark'});
        return (await browser.storage.local.get('language')).language === 'tr';
        """)
    try await open("library.html")
    try await check("Reload, language and theme", """
        return document.documentElement.lang==='tr' && document.documentElement.dataset.theme==='dark'
          && document.querySelector('.card')?.textContent.includes('phototaxis');
        """, retry: true)
    try await open("pdf.html")
    try await check("PDF picker", "return !document.querySelector('#choose').hidden", retry: true)
    let pdf = try Data(contentsOf: URL(fileURLWithPath: "docs/demo/census.pdf")).base64EncodedString()
    try await check("Synthetic PDF input", """
        const content = Uint8Array.fromBase64('\(pdf)');
        const dt = new DataTransfer(), input = document.querySelector('#file');
        dt.items.add(new File([content], 'census.pdf', {type:'application/pdf'}));
        input.files = dt.files;
        input.dispatchEvent(new Event('change'));
        return true;
        """)
    // WKWebView is detached. Background tabs can defer rendering, so verify
    // the actual PDF parse, persisted identity and reopen independently of paint.
    let rendered = "return document.querySelector('#name')?.textContent==='census.pdf' && new URL(location.href).searchParams.has('doc') && document.querySelector('#saveStatus').dataset.state==='saved'"
    try await check("PDF identity and local save", rendered, retry: true)
    guard let savedURL = view.url else { throw Failure("No document URL") }
    try await open("library.html")
    view.load(URLRequest(url: savedURL))
    try await check("PDF reopen from IndexedDB", rendered, retry: true)
    try await open("library.html")
    try await check("Library document and card kept", """
        const snap = await Cizi.store.snapshot();
        return snap.docs.length===1 && snap.docs[0].title==='census.pdf' && snap.rows.length===1;
        """)
    try await check("Archive, restore and remove a test document", """
        const [doc] = (await Cizi.store.snapshot()).docs;
        await Cizi.request('archive',{...doc,value:true});
        if (!(await Cizi.store.snapshot()).docs[0].archived) return false;
        await Cizi.request('archive',{...doc,value:false});
        await Cizi.request('purge',{...doc,targets:[]});
        const state = await Cizi.store.snapshot();
        return !state.docs.length && state.rows.length===1;
        """)
    try await open("menu.html")
    try await check("Popup runtime access", """
        const row = await Cizi.request('create',{text:'sediment', note:'tortu', color:'green'});
        return row.text==='sediment' && row.source==='manual';
        """)
    guard context.errors.isEmpty && web.errors.isEmpty else {
        throw Failure("WebKit reported errors: \(context.errors), \(web.errors)")
    }
}

do {
    try await verify()
} catch {
    print("FAIL", error)
    exit(1)
}
