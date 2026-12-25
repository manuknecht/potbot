"""Local web server for test-web.ps1. Usage: python serve.py <folder> <port>"""
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

folder, port = sys.argv[1], int(sys.argv[2])
# Windows can have wrong file types in the registry, so set them here.
SimpleHTTPRequestHandler.extensions_map.update({
    ".js": "text/javascript",
    ".webmanifest": "application/manifest+json",
})
handler = partial(SimpleHTTPRequestHandler, directory=folder)
ThreadingHTTPServer(("127.0.0.1", port), handler).serve_forever()
