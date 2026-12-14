"""Small in-memory sliding-window rate limiter.

Good enough for a single Render instance. If you scale to several replicas,
move this to Redis.
"""
import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, status


class RateLimiter:
    def __init__(self):
        self._hits: dict[str, deque] = defaultdict(deque)
        self._lock = threading.Lock()

    def hit(self, key: str, limit: int, window_seconds: int) -> bool:
        """Record a hit; return False if the key is over its limit."""
        if limit <= 0:
            return True
        now = time.monotonic()
        with self._lock:
            q = self._hits[key]
            while q and now - q[0] >= window_seconds:
                q.popleft()
            if len(q) >= limit:
                return False
            q.append(now)
            return True

    def check(self, key: str, limit: int, window_seconds: int, detail: str = "too_many_requests"):
        if not self.hit(key, limit, window_seconds):
            raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=detail)

    def reset(self):
        with self._lock:
            self._hits.clear()


limiter = RateLimiter()
