import type { ProfileAttribute } from "../api/types";

const PROFILE_TAG_RE = /\[\[([^\[\]]{1,200})\]\]/g;

/**
 * Parse brewer opt-in Beer Profile attributes from free-text fields:
 * - `[[Text]]` -> `{ label: null, value: "Text" }`
 * - `[[Label: Value]]` -> `{ label: "Label", value: "Value" }`
 */
export function extractProfileAttributes(
  texts: Array<string | null | undefined>,
  maxItems = 12
): ProfileAttribute[] {
  const results: ProfileAttribute[] = [];
  const seen = new Set<string>();

  for (const text of texts) {
    if (!text) continue;
    PROFILE_TAG_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = PROFILE_TAG_RE.exec(text)) !== null) {
      const raw = match[1].replace(/\s+/g, " ").trim();
      if (!raw) continue;
      let label: string | null = null;
      let value = raw;
      const colonIdx = raw.indexOf(":");
      if (colonIdx > 0) {
        const left = raw.slice(0, colonIdx).trim();
        const right = raw.slice(colonIdx + 1).trim();
        if (left && right && left.length <= 40) {
          label = left;
          value = right;
        }
      }
      const key = `${(label ?? "").toLowerCase()}::${value.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      results.push({ label, value });
      if (results.length >= maxItems) return results;
    }
  }
  return results;
}

/** Remove `[[` / `]]` markers cleanly when rendering prose on Beer Profiles. */
export function stripProfileSyntax(text: string | null | undefined): string {
  if (!text) return "";
  return text.replace(PROFILE_TAG_RE, (_m, inner: string) => inner.replace(/\s+/g, " ").trim()).trim();
}
