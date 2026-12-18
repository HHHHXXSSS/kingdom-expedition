#!/usr/bin/env python3
"""王国远征 · 试玩版启动器

在 build/ 目录上起一个只监听本机的静态服务器，并用默认浏览器打开试玩页。
用法:
    python scripts/launch.py            # 从 8123 起找空闲端口，自动打开浏览器
    python scripts/launch.py --no-open  # 只起服务器，不打开浏览器
按 Ctrl+C 或关闭窗口即可停止。
"""
from __future__ import annotations

import functools
import http.server
import pathlib
import sys
import threading
import webbrowser

HOST = "127.0.0.1"
FIRST_PORT = 8123
PORT_TRIES = 20
ROOT = pathlib.Path(__file__).resolve().parent.parent
BUILD = ROOT / "build"


class Handler(http.server.SimpleHTTPRequestHandler):
    """补齐 MIME 类型并禁用缓存，避免重新打包后浏览器仍用旧资源。"""

    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".html": "text/html; charset=utf-8",
        ".js": "text/javascript; charset=utf-8",
        ".mjs": "text/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".svg": "image/svg+xml",
        ".ttf": "font/ttf",
        ".webmanifest": "application/manifest+json",
    }

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt: str, *args: object) -> None:
        sys.stdout.write(f"  [{self.log_date_time_string()}] {fmt % args}\n")
        sys.stdout.flush()


def bind_server() -> tuple[int, http.server.ThreadingHTTPServer]:
    handler = functools.partial(Handler, directory=str(BUILD))
    for port in range(FIRST_PORT, FIRST_PORT + PORT_TRIES):
        try:
            server = http.server.ThreadingHTTPServer((HOST, port), handler)
        except OSError:
            continue
        return port, server
    raise OSError(f"{FIRST_PORT}-{FIRST_PORT + PORT_TRIES - 1} 端口都被占用")


def main() -> int:
    index = BUILD / "index.html"
    if not index.is_file():
        print(f"[错误] 找不到试玩构建: {index}")
        print("       请先执行: npm run build 或 node scripts/standalone.mjs build")
        return 1

    try:
        port, server = bind_server()
    except OSError as exc:
        print(f"[错误] 无法启动本地服务器: {exc}")
        return 1

    url = f"http://{HOST}:{port}/index.html"
    print("=" * 48)
    print("  王国远征 · 试玩版")
    print(f"  地址: {url}")
    print(f"  目录: {BUILD}")
    print("  按 Ctrl+C 或关闭本窗口即可停止服务器")
    print("=" * 48)
    sys.stdout.flush()

    if "--no-open" not in sys.argv:
        threading.Timer(0.3, webbrowser.open, args=(url,)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n已停止本地服务器。")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
