"""Small stdlib HTTP service for the Python engine.

  POST /convert   JSON body { imageBase64, options } -> same JSON as /api/convert
  GET  /health

Environment: HOST (default 127.0.0.1), PORT (default 8001), PY_ENGINE_TOKEN (optional, checked against header x-engine-token).
"""
from __future__ import annotations

import base64
import json
import os
import re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from .api import ENGINE_VERSION, convert_image_bytes

MAX_BODY = 16 * 1024 * 1024
TOKEN = os.environ.get('PY_ENGINE_TOKEN', '')


class Handler(BaseHTTPRequestHandler):
    server_version = 'AlyaVectorPy/' + ENGINE_VERSION

    def _send(self, code: int, obj: dict):
        body = json.dumps(obj).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):
        if os.environ.get('PY_ENGINE_LOG'):
            super().log_message(fmt, *args)

    def do_GET(self):
        if self.path.split('?')[0] == '/health':
            self._send(200, dict(ok=True, engine='python', version=ENGINE_VERSION))
        else:
            self._send(404, dict(ok=False, error='Tidak ditemukan.'))

    def do_POST(self):
        if self.path.split('?')[0] != '/convert':
            return self._send(404, dict(ok=False, error='Tidak ditemukan.'))
        if TOKEN and self.headers.get('x-engine-token') != TOKEN:
            return self._send(401, dict(ok=False, error='Token engine tidak valid.'))
        try:
            n = int(self.headers.get('Content-Length') or 0)
            if n <= 0 or n > MAX_BODY:
                return self._send(413, dict(ok=False, error='Ukuran payload tidak valid (maks 16 MB).'))
            payload = json.loads(self.rfile.read(n).decode('utf-8'))
            b64 = re.sub(r'^data:[^;]+;base64,', '', str(payload.get('imageBase64', '')))
            if not b64:
                return self._send(400, dict(ok=False, error='Field "imageBase64" wajib diisi.'))
            opts = payload.get('options') if isinstance(payload.get('options'), dict) else {}
            self._send(200, convert_image_bytes(base64.b64decode(b64), opts))
        except ValueError as exc:
            self._send(400, dict(ok=False, error=str(exc)))
        except Exception as exc:
            self._send(500, dict(ok=False, error=f'Engine Python gagal: {exc}'))


def main():
    host, port = os.environ.get('HOST', '127.0.0.1'), int(os.environ.get('PORT', '8001'))
    print(f'AlyaVector Python engine {ENGINE_VERSION} di http://{host}:{port}')
    ThreadingHTTPServer((host, port), Handler).serve_forever()


if __name__ == '__main__':
    main()
