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

  @override
  void initState() {
    super.initState();
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(const Color(0xFFF6F3E6)) // paper
      ..setNavigationDelegate(NavigationDelegate(
        // the web build must be present in assets/web (see build_apk.sh)
        onWebResourceError: (err) {
          if (err.isForMainFrame ?? false) {
            setState(() => _failed = true);
          }
        },
      ))
      ..loadFlutterAsset('assets/web/index.html');
  }

  @override
  Widget build(BuildContext context) {
    if (_failed) {
      return const Scaffold(
        backgroundColor: Color(0xFFF6F3E6),
        body: Center(
          child: Padding(
            padding: EdgeInsets.all(32),
            child: Text(
              'Web build missing.\nRun android_app/build_apk.sh so assets/web/ is populated.',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 16, color: Color(0xFF1A30C0)),
            ),
          ),
        ),
      );
    }
    return Scaffold(
      body: WebViewWidget(controller: _controller),
    );
  }
}
