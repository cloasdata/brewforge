"""Explicit opt-in Beer Profile attribute syntax (`[[Text]]` and `[[Label: Value]]`).

Private brewing notes, grain bills, hop weights, and schedules are never exposed on
public Beer Profiles. Brewers can explicitly opt-in individual highlights from notes or
ingredient details using double square brackets:

- ``[[Mit frischer Orangenschale verfeinert]]`` -> ``ProfileAttribute(label=None, value="Mit frischer Orangenschale verfeinert")``
- ``[[Hefe: Feine Banane & Nelke]]`` -> ``ProfileAttribute(label="Hefe", value="Feine Banane & Nelke")``
"""

from __future__ import annotations

import re
from collections.abc import Iterable
from dataclasses import dataclass

_PROFILE_TAG_RE = re.compile(r"\[\[([^\[\]]{1,200})\]\]")


@dataclass(frozen=True)
class ProfileAttribute:
    """Single brewer-curated highlight for display on the Beer Profile."""

    label: str | None
    value: str


def extract_profile_attributes(
    texts: Iterable[str | None],
    *,
    max_items: int = 12,
) -> list[ProfileAttribute]:
    """Extract deduplicated `[[Text]]` and `[[Label: Value]]` tags in order."""
    results: list[ProfileAttribute] = []
    seen: set[tuple[str, str]] = set()

    for text in texts:
        if not text:
            continue
        for match in _PROFILE_TAG_RE.finditer(text):
            raw = " ".join(match.group(1).split()).strip()
            if not raw:
                continue
            label: str | None = None
            value = raw
            if ":" in raw:
                left, right = raw.split(":", 1)
                left_clean = left.strip()
                right_clean = right.strip()
                if left_clean and right_clean and len(left_clean) <= 40:
                    label = left_clean
                    value = right_clean
            key = ((label or "").lower(), value.lower())
            if key in seen:
                continue
            seen.add(key)
            results.append(ProfileAttribute(label=label, value=value))
            if len(results) >= max_items:
                return results

    return results


def strip_profile_syntax(text: str) -> str:
    """Render text containing `[[...]]` cleanly for Beer Profile prose (without brackets)."""
    if not text:
        return ""

    def _replace(match: re.Match[str]) -> str:
        return " ".join(match.group(1).split()).strip()

    return _PROFILE_TAG_RE.sub(_replace, text).strip()
