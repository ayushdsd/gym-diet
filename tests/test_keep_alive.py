import asyncio
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest
from fastapi.testclient import TestClient

from app.services import keep_alive


@pytest.fixture(autouse=True)
def _clean_env(monkeypatch):
    for name in ("KEEP_ALIVE_ENABLED", "KEEP_ALIVE_URL", "RENDER_EXTERNAL_URL", "KEEP_ALIVE_INTERVAL_SECONDS"):
        monkeypatch.delenv(name, raising=False)


def test_off_without_a_public_url():
    assert keep_alive.keep_alive_url() is None


def test_uses_render_external_url(monkeypatch):
    monkeypatch.setenv("RENDER_EXTERNAL_URL", "https://gym-diet-api.onrender.com/")
    assert keep_alive.keep_alive_url() == "https://gym-diet-api.onrender.com/health"


def test_explicit_url_wins(monkeypatch):
    monkeypatch.setenv("RENDER_EXTERNAL_URL", "https://a.onrender.com")
    monkeypatch.setenv("KEEP_ALIVE_URL", "https://b.example.com/health")
    assert keep_alive.keep_alive_url() == "https://b.example.com/health"


def test_can_be_disabled(monkeypatch):
    monkeypatch.setenv("RENDER_EXTERNAL_URL", "https://a.onrender.com")
    monkeypatch.setenv("KEEP_ALIVE_ENABLED", "false")
    assert keep_alive.keep_alive_url() is None


def test_rejects_non_http_url(monkeypatch):
    monkeypatch.setenv("KEEP_ALIVE_URL", "ftp://x")
    assert keep_alive.keep_alive_url() is None


def test_interval_default_and_bounds(monkeypatch):
    assert keep_alive.keep_alive_interval() == 600
    monkeypatch.setenv("KEEP_ALIVE_INTERVAL_SECONDS", "5")
    assert keep_alive.keep_alive_interval() == 60
    monkeypatch.setenv("KEEP_ALIVE_INTERVAL_SECONDS", "abc")
    assert keep_alive.keep_alive_interval() == 600


class _Handler(BaseHTTPRequestHandler):
    hits = 0

    def do_GET(self):
        type(self).hits += 1
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b'{"status":"ok"}')

    def log_message(self, *args):
        pass


def test_loop_pings_and_survives_failures(monkeypatch):
    server = HTTPServer(("127.0.0.1", 0), _Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/health"
    real_sleep = asyncio.sleep

    async def fast_sleep(_seconds):
        await real_sleep(0.01)

    monkeypatch.setattr(keep_alive.asyncio, "sleep", fast_sleep)

    async def scenario():
        # A dead URL first: the loop must log and keep going, not crash
        bad = asyncio.create_task(keep_alive.run_keep_alive("http://127.0.0.1:1/health", 600))
        await real_sleep(0.2)
        assert not bad.done()
        await keep_alive.stop_keep_alive(bad)

        good = asyncio.create_task(keep_alive.run_keep_alive(url, 600))
        for _ in range(100):
            if _Handler.hits >= 2:
                break
            await real_sleep(0.05)
        await keep_alive.stop_keep_alive(good)
        assert good.cancelled() or good.done()

    try:
        asyncio.run(scenario())
    finally:
        server.shutdown()
    assert _Handler.hits >= 2


def test_app_starts_and_stops_with_pinger(monkeypatch):
    monkeypatch.setenv("KEEP_ALIVE_URL", "http://127.0.0.1:1/health")
    from app.main import app

    with TestClient(app) as client:
        assert client.get("/health").json() == {"status": "ok"}
