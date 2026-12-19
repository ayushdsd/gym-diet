"""Keep the free Render instance awake by pinging our own public /health URL.

Render's free plan spins a web service down after 15 minutes with no inbound
traffic, and the next request then waits ~30-60 s for a cold start. A request to
localhost never leaves the container, so it doesn't count: the ping has to go out
to the public URL and come back in through Render's proxy.

The pinger only runs when a public URL is known: KEEP_ALIVE_URL, or Render's own
RENDER_EXTERNAL_URL (set automatically on every Render web service). Locally and
in tests neither is set, so nothing runs. Set KEEP_ALIVE_ENABLED=false to turn it off.

It can't wake an instance that is already asleep (nothing is running to send the
ping), so after a deploy the first request still starts it; from then on it stays up.
"""

from __future__ import annotations

import asyncio
import logging
import os
import urllib.request

logger = logging.getLogger("app.keep_alive")

DEFAULT_INTERVAL_SECONDS = 600  # 10 min, safely under Render's 15 min idle limit
MIN_INTERVAL_SECONDS = 60
REQUEST_TIMEOUT_SECONDS = 30


def keep_alive_url() -> str | None:
    """The full URL to ping, or None when the pinger should stay off."""
    if os.getenv("KEEP_ALIVE_ENABLED", "true").strip().lower() in ("0", "false", "no", "off"):
        return None
    url = (os.getenv("KEEP_ALIVE_URL") or "").strip()
    if not url:
        base = (os.getenv("RENDER_EXTERNAL_URL") or "").strip().rstrip("/")
        if not base:
            return None
        url = f"{base}/health"
    if not url.startswith(("http://", "https://")):
        logger.warning("KEEP_ALIVE_URL must start with http:// or https://; keep-alive is off")
        return None
    return url


def keep_alive_interval() -> int:
    raw = os.getenv("KEEP_ALIVE_INTERVAL_SECONDS", str(DEFAULT_INTERVAL_SECONDS))
    try:
        seconds = int(raw)
    except ValueError:
        logger.warning("KEEP_ALIVE_INTERVAL_SECONDS=%r is not a number; using %s", raw, DEFAULT_INTERVAL_SECONDS)
        seconds = DEFAULT_INTERVAL_SECONDS
    return max(MIN_INTERVAL_SECONDS, seconds)


def _ping_once(url: str) -> int:
    req = urllib.request.Request(url, headers={"User-Agent": "gym-diet-keep-alive"})
    with urllib.request.urlopen(req, timeout=REQUEST_TIMEOUT_SECONDS) as resp:
        return resp.status


async def run_keep_alive(url: str, interval: int) -> None:
    """Ping `url` every `interval` seconds until cancelled. Never raises on a failed ping."""
    logger.info("Keep-alive on: pinging %s every %s s", url, interval)
    while True:
        await asyncio.sleep(interval)
        try:
            status = await asyncio.to_thread(_ping_once, url)
            logger.info("Keep-alive ping %s -> %s", url, status)
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # network blips must never stop the loop
            logger.warning("Keep-alive ping %s failed: %s", url, exc)


def start_keep_alive() -> asyncio.Task | None:
    url = keep_alive_url()
    if not url:
        return None
    return asyncio.create_task(run_keep_alive(url, keep_alive_interval()), name="keep-alive")


async def stop_keep_alive(task: asyncio.Task | None) -> None:
    if task is None:
        return
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass
