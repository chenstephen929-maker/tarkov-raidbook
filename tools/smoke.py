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
        def fetch(path):
            with opener.open(url+path, timeout=10) as response:
                body = response.read()
                file = path.split('?')[0] or "index.html"
                assert response.status == 200 and body == (base/"public"/file).read_bytes(), path
                if file.endswith(".json"):
                    return json.loads(body)
                if not path:
                    assert b'src="app.js"' in body and b'href="style.css"' in body
                return body

        paths = ["", "app.js", "style.css", "brand.svg", "contour.svg",
                 "maps/SOURCES.md", "maps/LICENSE-CC-BY-NC-SA-4.0.md", "maps/LICENSE-tarkov-dev.txt",
                 "maps/SVG-README.md", "data/story.json", "data/items.json", "data/tasks.json"]
        for scene in fetch("maps/maps.json"):
            paths.append("maps/relief/" + scene["id"] + ".json")
            paths.append(scene['thumbnail'])
            paths.extend(f['image'] for f in scene['floors'])
            paths.extend(v['markersFile'] for v in [scene, *scene['variants']])
        paths += ["tracking.js", "tracking.css", "relief.js"]
        paths += ["data/task-maps/" + p.name for p in sorted((base / "public/data/task-maps").glob("*.json"))]
        for path in paths:
            assert fetch(path), path
        print(f"OK: {len(paths)+1} responses under project subpath, including versioned map assets.")
    finally:
        server.shutdown()
        thread.join()

