"""Serve public/ on an ephemeral loopback port and test a project subpath."""
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
import json
from urllib.request import build_opener, ProxyHandler

base = Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass
    def translate_path(self, path):
        prefix = "/tarkov-raidbook/"
        if not path.startswith(prefix):
            raise ValueError("bad test URL")
        return super().translate_path("/" + path[len(prefix):])

with ThreadingHTTPServer(("127.0.0.1",0),partial(Handler,directory=str(base/"public"))) as server:
    thread = Thread(target=server.serve_forever,daemon=True)
    thread.start()
    try:
        opener = build_opener(ProxyHandler({}))
        url = f"http://127.0.0.1:{server.server_port}/tarkov-raidbook/"
        for path in ("","app.js","style.css","maps/maps.json","data/story.json","data/items.json","data/tasks.json"):
            with opener.open(url+path, timeout=10) as response:
                body = response.read()
                assert response.status == 200 and len(body)>100
                if path.endswith(".json"):
                    assert json.loads(body)
                if not path:
                    assert b'src="app.js"' in body and b'href="style.css"' in body
        print("OK: project subpath, web assets and all data feeds.")
    finally:
        server.shutdown()
        thread.join()

