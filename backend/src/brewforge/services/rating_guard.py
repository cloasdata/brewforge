"""Bottle-in-hand verification & attempt rate limiting for public beer profile ratings."""

from __future__ import annotations

import hmac
import re
import secrets
import time
from collections import deque
from dataclasses import dataclass
from datetime import date
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from brewforge.models.brew import Brew

LOT_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
MAX_FAILED_ATTEMPTS = 5
LOCKOUT_SECONDS = 30 * 60
MAX_RATINGS_PER_WINDOW = 3
RATING_WINDOW_SECONDS = 60 * 60


def generate_lot_code(brew_number: int) -> str:
    """Generate a human-friendly, unambiguous bottle lot code (e.g. BF-02-7K4M)."""
    suffix = "".join(secrets.choice(LOT_ALPHABET) for _ in range(4))
    return f"BF-{brew_number:02d}-{suffix}"


def _norm_code(value: str) -> str:
    return re.sub(r"[\s\-_./]+", "", value.strip().upper())


def _matches_date(user_input: str, target: date) -> bool:
    """Flexibly match common German/ISO/short bottle label date formats."""
    raw = user_input.strip()
    if not raw:
        return False

    # ISO YYYY-MM-DD or YYYY/MM/DD or YYYY.MM.DD
    m_iso = re.fullmatch(r"(\d{4})[-./](\d{1,2})[-./](\d{1,2})", raw)
    if m_iso:
        y, mo, d = int(m_iso.group(1)), int(m_iso.group(2)), int(m_iso.group(3))
        return y == target.year and mo == target.month and d == target.day

    # German / European DD.MM.YYYY, DD.MM.YY, DD/MM/YYYY
    m_eu = re.fullmatch(r"(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})", raw)
    if m_eu:
        d, mo, y_raw = int(m_eu.group(1)), int(m_eu.group(2)), int(m_eu.group(3))
        y = 2000 + y_raw if y_raw < 100 else y_raw
        return y == target.year and mo == target.month and d == target.day

    # Month/Year only (MM.YYYY, MM/YYYY, MM-YY) — very common on bottle MHD stamps
    m_my = re.fullmatch(r"(\d{1,2})[./-](\d{2}|\d{4})", raw)
    if m_my:
        mo, y_raw = int(m_my.group(1)), int(m_my.group(2))
        y = 2000 + y_raw if y_raw < 100 else y_raw
        return y == target.year and mo == target.month

    # Compact digits: DDMMYYYY or YYYYMMDD
    digits = re.sub(r"\D", "", raw)
    if len(digits) == 8:
        d1, m1, y1 = int(digits[0:2]), int(digits[2:4]), int(digits[4:8])
        if y1 == target.year and m1 == target.month and d1 == target.day:
            return True
        y2, m2, d2 = int(digits[0:4]), int(digits[4:6]), int(digits[6:8])
        if y2 == target.year and m2 == target.month and d2 == target.day:
            return True

    return False


def effective_challenge_type(brew: Brew) -> str:
    """Resolve the active dynamic challenge type with safe fallbacks if a date/custom answer is unset."""
    ctype = (brew.rating_challenge_type or "lot").strip().lower()
    if ctype == "best_before" and brew.best_before_date is not None:
        return "best_before"
    if ctype == "bottled_date" and brew.bottled_at is not None:
        return "bottled_date"
    if ctype == "custom" and (brew.rating_challenge_answer or "").strip():
        return "custom"
    return "lot"


def build_challenge_prompt(brew: Brew) -> tuple[str, str, str]:
    """Return `(effective_type, prompt_de, prompt_en)` without leaking the expected answer."""
    ctype = effective_challenge_type(brew)
    custom_prompt = (brew.rating_challenge_prompt or "").strip()

    if ctype == "best_before":
        return (
            "best_before",
            custom_prompt or "Lies das Mindesthaltbarkeitsdatum (MHD) vom Flaschenetikett ab (z. B. TT.MM.JJJJ oder MM/JJJJ).",
            custom_prompt or "Read the Best Before date from the bottle label (e.g. DD.MM.YYYY or MM/YYYY).",
        )
    if ctype == "bottled_date":
        return (
            "bottled_date",
            custom_prompt or "Lies das Abfülldatum vom Flaschenetikett ab (z. B. TT.MM.JJJJ).",
            custom_prompt or "Read the bottling date from the bottle label (e.g. DD.MM.YYYY).",
        )
    if ctype == "custom":
        return (
            "custom",
            custom_prompt or "Lies das Prüfwort bzw. den Code vom Flaschenetikett ab.",
            custom_prompt or "Enter the verification word or code printed on the bottle label.",
        )
    return (
        "lot",
        custom_prompt or "Lies den Lot- / Flaschen-Code vom Etikett ab (z. B. BF-01-XXXX).",
        custom_prompt or "Read the Lot / Bottle Code printed on the label (e.g. BF-01-XXXX).",
    )


def is_valid_qr_key(brew: Brew, qr_key: str | None) -> bool:
    expected = (brew.rating_qr_key or "").strip()
    candidate = (qr_key or "").strip()
    if not expected or not candidate:
        return False
    return hmac.compare_digest(expected, candidate)


def verify_bottle_challenge(
    brew: Brew, qr_key: str | None, challenge_answer: str | None
) -> tuple[bool, str]:
    """Verify whether a guest may submit a rating via QR key or bottle-label challenge."""
    mode = (brew.rating_verification_mode or "label_or_qr").strip().lower()
    if mode == "closed":
        return False, "closed"
    if mode == "open":
        return True, "open"

    if is_valid_qr_key(brew, qr_key):
        return True, "qr"

    if mode == "qr_only":
        return False, "qr_only"

    answer = (challenge_answer or "").strip()
    if not answer:
        return False, "missing"

    ctype = effective_challenge_type(brew)
    if ctype == "best_before" and brew.best_before_date is not None:
        return _matches_date(answer, brew.best_before_date), "best_before"
    if ctype == "bottled_date" and brew.bottled_at is not None:
        return _matches_date(answer, brew.bottled_at.date()), "bottled_date"
    if ctype == "custom" and (brew.rating_challenge_answer or "").strip():
        return _norm_code(answer) == _norm_code(brew.rating_challenge_answer), "custom"

    expected_lot = (brew.bottle_lot_code or "").strip() or f"BF-{brew.brew_number:02d}"
    return _norm_code(answer) == _norm_code(expected_lot), "lot"


@dataclass
class AttemptStatus:
    locked_seconds: int
    attempts_remaining: int


class RatingRateLimiter:
    """In-memory per-(IP, public_token) failed-attempt lockout & rating rate limiter."""

    def __init__(
        self,
        max_failed: int = MAX_FAILED_ATTEMPTS,
        lockout_seconds: int = LOCKOUT_SECONDS,
        max_ratings: int = MAX_RATINGS_PER_WINDOW,
        rating_window_seconds: int = RATING_WINDOW_SECONDS,
    ) -> None:
        self.max_failed = max_failed
        self.lockout_seconds = lockout_seconds
        self.max_ratings = max_ratings
        self.rating_window_seconds = rating_window_seconds
        self._failures: dict[tuple[str, str], deque[float]] = {}
        self._locked_until: dict[tuple[str, str], float] = {}
        self._ratings: dict[tuple[str, str], deque[float]] = {}

    def reset(self) -> None:
        self._failures.clear()
        self._locked_until.clear()
        self._ratings.clear()

    def _prune(self, key: tuple[str, str], now: float) -> None:
        if key in self._locked_until and self._locked_until[key] <= now:
            del self._locked_until[key]
            self._failures.pop(key, None)
        q = self._failures.get(key)
        if q is not None:
            cutoff = now - self.lockout_seconds
            while q and q[0] < cutoff:
                q.popleft()
            if not q:
                self._failures.pop(key, None)
        rq = self._ratings.get(key)
        if rq is not None:
            rcut = now - self.rating_window_seconds
            while rq and rq[0] < rcut:
                rq.popleft()
            if not rq:
                self._ratings.pop(key, None)

    def get_status(self, client_ip: str, public_token: str) -> AttemptStatus:
        now = time.monotonic()
        key = (client_ip, public_token)
        self._prune(key, now)
        until = self._locked_until.get(key, 0.0)
        if until > now:
            return AttemptStatus(locked_seconds=int(until - now) + 1, attempts_remaining=0)
        failed = len(self._failures.get(key, ()))
        return AttemptStatus(
            locked_seconds=0,
            attempts_remaining=max(0, self.max_failed - failed),
        )

    def record_failure(self, client_ip: str, public_token: str) -> AttemptStatus:
        now = time.monotonic()
        key = (client_ip, public_token)
        self._prune(key, now)
        q = self._failures.setdefault(key, deque())
        q.append(now)
        if len(q) >= self.max_failed:
            self._locked_until[key] = now + self.lockout_seconds
            return AttemptStatus(locked_seconds=self.lockout_seconds, attempts_remaining=0)
        return AttemptStatus(
            locked_seconds=0,
            attempts_remaining=max(0, self.max_failed - len(q)),
        )

    def check_rating_quota(self, client_ip: str, public_token: str) -> bool:
        now = time.monotonic()
        key = (client_ip, public_token)
        self._prune(key, now)
        return len(self._ratings.get(key, ())) < self.max_ratings

    def clear_failures(self, client_ip: str, public_token: str) -> None:
        """Reset failed attempts after valid verification without consuming rating quota."""
        key = (client_ip, public_token)
        self._failures.pop(key, None)
        self._locked_until.pop(key, None)

    def record_success(self, client_ip: str, public_token: str) -> None:
        now = time.monotonic()
        key = (client_ip, public_token)
        self._failures.pop(key, None)
        self._locked_until.pop(key, None)
        self._ratings.setdefault(key, deque()).append(now)


def extract_client_ip(request: Any) -> str:
    """Extract client IP cleanly behind Caddy / reverse proxies or direct connections."""
    xff = request.headers.get("x-forwarded-for", "")
    if xff:
        first = xff.split(",")[0].strip()
        if first:
            return first
    xri = request.headers.get("x-real-ip", "").strip()
    if xri:
        return xri
    client = getattr(request, "client", None)
    if client and getattr(client, "host", None):
        return str(client.host)
    return "unknown"


rating_limiter = RatingRateLimiter()
