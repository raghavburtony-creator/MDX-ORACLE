import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import pytest

import train as t

CONTENT = bytes(range(256)) * 400


@pytest.fixture
def server():
    """A web server that cuts the connection halfway for the first `failures` requests."""
    state = {"failures": 0, "ranges": []}

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            # Like the chilli and cabbage photo site: Python's default client name is refused.
            if self.headers.get("User-Agent", "").startswith("Python-urllib"):
                self.send_error(403)
                return
            wanted = self.headers.get("Range")
            state["ranges"].append(wanted)
            start = int(wanted.split("=")[1].rstrip("-")) if wanted else 0
            body = CONTENT[start:]
            self.send_response(206 if wanted else 200)
            self.send_header("Content-Length", str(len(body)))
            if wanted:
                self.send_header("Content-Range", f"bytes {start}-{len(CONTENT) - 1}/{len(CONTENT)}")
            self.end_headers()
            if state["failures"] > 0:
                state["failures"] -= 1
                body = body[: len(body) // 2]
            self.wfile.write(body)

        def log_message(self, *args):
            pass

    web = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=web.serve_forever, daemon=True).start()
    state["url"] = f"http://127.0.0.1:{web.server_port}/photo"
    yield state
    web.shutdown()


def test_a_broken_download_carries_on_where_it_stopped(server, tmp_path):
    server["failures"] = 2
    target = tmp_path / "file.bin"
    t.download(server["url"], target, pause=0)
    assert target.read_bytes() == CONTENT
    assert server["ranges"][0] is None
    assert server["ranges"][1] == f"bytes={len(CONTENT) // 2}-"


def test_a_download_that_keeps_breaking_raises_and_leaves_no_finished_file(server, tmp_path):
    server["failures"] = 99
    target = tmp_path / "file.bin"
    with pytest.raises(OSError):
        t.download(server["url"], target, attempts=3, pause=0)
    assert not target.exists()


def test_download_names_itself_so_the_photo_site_accepts_it(server, tmp_path):
    target = tmp_path / "file.bin"
    t.download(server["url"], target, attempts=1, pause=0)
    assert target.read_bytes() == CONTENT
