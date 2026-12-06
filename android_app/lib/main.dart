// Doodle District: Ultimate — Android wrapper.
//
// The game itself is the Vite/Three.js web build; this app loads it from the asset
// bundle in a fullscreen landscape WebView. Touch controls live in the web game
// (src/touch.js), so no native UI is needed beyond the shell.
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:webview_flutter/webview_flutter.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  // landscape + immersive: the game draws its own HUD
  SystemChrome.setPreferredOrientations(const [
    DeviceOrientation.landscapeLeft,
    DeviceOrientation.landscapeRight,
  ]);
  SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
  runApp(const DoodleApp());
}

class DoodleApp extends StatelessWidget {
  const DoodleApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Doodle District',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(brightness: Brightness.light, useMaterial3: true),
      home: const GamePage(),
    );
  }
}

class GamePage extends StatefulWidget {
  const GamePage({super.key});

  @override
  State<GamePage> createState() => _GamePageState();
}

class _GamePageState extends State<GamePage> {
  late final WebViewController _controller;
  bool _failed = false;
  bool _pageLoaded = false;
  String _error = '';
  String _console = '';

  @override
  void initState() {
    super.initState();
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(const Color(0xFFF6F3E6)) // paper
      ..setNavigationDelegate(NavigationDelegate(
        // the web build must be present in assets/web (see build_apk.sh).
        // isForMainFrame can be null on older WebViews — never swallow that:
        // a main-frame load failure must surface, or the user sees white.
        onWebResourceError: (err) {
          debugPrint('webview error: ${err.errorCode} ${err.description} ${err.url}');
          if (err.isForMainFrame != false) {
            setState(() {
              _failed = true;
              _error = 'code ${err.errorCode}: ${err.description}\n${err.url ?? ''}';
            });
          }
        },
        onPageFinished: (_) {
          _controller.currentUrl().then((u) => debugPrint('webview finished: $u'));
          if (!_pageLoaded) setState(() => _pageLoaded = true);
        },
      ))
      // console output lands in logcat AND in a small on-screen banner
      ..setOnConsoleMessage((msg) {
        debugPrint('webview: ${msg.message}');
        final t = msg.message.trim();
        if (t.isEmpty) return;
        setState(() => _console = t.length > 160 ? t.substring(0, 160) : t);
      })
      ..loadFlutterAsset('assets/web/index.html');
  }

  Widget _loading() {
    return const ColoredBox(
      color: Color(0xFFF6F3E6),
      child: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            SizedBox(
              width: 46,
              height: 46,
              child: CircularProgressIndicator(
                color: Color(0xFF1A30C0),
                strokeWidth: 5,
              ),
            ),
            SizedBox(height: 18),
            Text(
              'Doodle District: Ultimate',
              style: TextStyle(
                fontSize: 20,
                fontWeight: FontWeight.w800,
                color: Color(0xFF1A30C0),
              ),
            ),
            SizedBox(height: 6),
            Text(
              'Sketching the district…',
              style: TextStyle(fontSize: 13, color: Color(0xFF1A30C0)),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_failed) {
      return Scaffold(
        backgroundColor: const Color(0xFFF6F3E6),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Text(
                  'Failed to load the game',
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                    color: Color(0xFFD02030),
                  ),
                ),
                const SizedBox(height: 10),
                Text(
                  _error.isEmpty
                      ? 'assets/web/index.html missing — run android_app/build_apk.sh first'
                      : _error,
                  textAlign: TextAlign.center,
                  style: const TextStyle(fontSize: 13, color: Color(0xFF1A30C0)),
                ),
              ],
            ),
          ),
        ),
      );
    }
    return Scaffold(
      backgroundColor: const Color(0xFFF6F3E6), // never white, even before the WebView paints
      body: Stack(
        fit: StackFit.expand,
        children: [
          WebViewWidget(controller: _controller),
          // native loading page until the web game finishes loading
          if (!_pageLoaded) _loading(),
          // last console/error line, visible while the WebView is up
          if (_pageLoaded && _console.isNotEmpty)
            Positioned(
              left: 8,
              right: 8,
              bottom: 6,
              child: Text(
                'console: $_console',
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontSize: 10,
                  color: Color(0xFFD02030),
                  backgroundColor: Color(0xFFF6F3E6),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
