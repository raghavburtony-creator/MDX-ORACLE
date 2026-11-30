"""Checks that the files in deploy/ agree with each other and with the app.

Nothing here sets up a server.
"""

import re
import shutil
import subprocess
from pathlib import Path

import pytest

from backend.app import MAX_PHOTO_BYTES

ROOT = Path(__file__).resolve().parents[2]
DEPLOY = ROOT / "deploy"


def read(name):
    return (DEPLOY / name).read_text(encoding="utf-8")


def test_caddy_lets_the_largest_allowed_photo_through_but_not_much_more():
    megabytes = int(re.search(r"max_size (\d+)MB", read("Caddyfile")).group(1))
    cap = megabytes * 1000 * 1000  # Caddy's MB is decimal
    assert MAX_PHOTO_BYTES + 100_000 < cap < 2 * MAX_PHOTO_BYTES


def test_caddy_forwards_to_the_port_the_service_listens_on():
    host, port = re.search(r"--host (\S+) --port (\d+)", read("cropapp.service")).groups()
    assert host == "127.0.0.1"  # never open to the internet without Caddy
    assert f"reverse_proxy {host}:{port}" in read("Caddyfile")
    assert f"http://{host}:{port}/" in read("setup.sh")


def test_service_leaves_forwarded_headers_to_the_app():
    assert "--no-proxy-headers" in read("cropapp.service")


def test_no_real_address_is_committed():
    assert "__DOMAIN__" in read("Caddyfile")
    assert "s/__DOMAIN__/$domain/" in read("setup.sh")
    for file in DEPLOY.iterdir():
        found = re.findall(r"\b\d{1,3}(?:\.\d{1,3}){3}\b", file.read_text(encoding="utf-8"))
        assert set(found) <= {"127.0.0.1"}, file.name


@pytest.mark.skipif(shutil.which("bash") is None, reason="needs bash")
@pytest.mark.parametrize("args", [[], ["example.org"], ["1.2.3"]])
def test_setup_script_refuses_anything_but_an_ip_address(args):
    # Relative path: a Windows path would not work in every bash.
    result = subprocess.run(["bash", "deploy/setup.sh", *args], cwd=ROOT,
                            capture_output=True, text=True, timeout=30)
    assert result.returncode == 1
    assert "Usage:" in result.stderr
