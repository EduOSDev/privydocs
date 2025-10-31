/**
 * src/utils/redact.js
 *
 * Simple client-side redaction utilities.
 * - detectEntities(text): returns detected PII-like matches (emails, phones, ssn-like, credits, urls)
 * - redactAll(text): returns the text with all detected entities replaced by [REDACTED]
 * - redactSpecific(text, matchObj): replace only the specific match occurrence
 *
 * Note: This is intentionally conservative and regex-based.
 * For high-assurance redaction, combine with an AI-based NER model (Prompt API) for better recall.
 */

/**
 * Returns an array of detected entity objects:
 * [{ id, type, match, start, end }]
 */
export function detectEntities(text = "") {
  if (!text) return [];

  const detectors = [
    // Emails
    { type: "email", re: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-z]{2,}/g },
    // International phone numbers (very permissive)
    { type: "phone", re: /(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{2,4}\)?[\s-]?)?\d{3,4}[\s-]?\d{3,4}/g },
    // Simple SSN-like patterns (US-style)
    { type: "ssn", re: /\b\d{3}-\d{2}-\d{4}\b/g },
    // Credit card-like numbers (groups of 4 digits)
    { type: "credit_card", re: /\b(?:\d[ -]*?){13,19}\b/g },
    // URLs
    { type: "url", re: /https?:\/\/[^\s/$.?#].[^\s]*/g },
    // Dates (YYYY-MM-DD or DD/MM/YYYY etc. — permissive)
    { type: "date", re: /\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{2,4})\b/g }
  ];

  const results = [];
  let idCounter = 1;

  for (const det of detectors) {
    const re = det.re;
    let m;
    while ((m = re.exec(text)) !== null) {
      // Avoid zero-length matches (regex catastrophe)
      if (!m[0]) continue;
      results.push({
        id: idCounter++,
        type: det.type,
        match: m[0],
        start: m.index,
        end: m.index + m[0].length
      });
    }
  }

  // Sort by start index for deterministic behavior
  results.sort((a, b) => a.start - b.start);
  return results;
}

/**
 * Replace all detected entities with "[REDACTED]" preserving spacing.
 * Returns the redacted text and metadata about replacements.
 */
export function redactAll(text = "") {
  const entities = detectEntities(text);
  if (!entities.length) return { redacted: text, replacements: [] };

  // We'll build the redacted string by slicing to avoid offset shifting issues.
  let cursor = 0;
  let out = "";
  const replacements = [];

  for (const ent of entities) {
    // Append chunk before match
    out += text.slice(cursor, ent.start);
    // Append redaction marker
    out += "[REDACTED]";
    replacements.push({ id: ent.id, type: ent.type, original: ent.match });
    cursor = ent.end;
  }
  // Append remainder
  out += text.slice(cursor);

  return { redacted: out, replacements };
}

/**
 * Redact a specific occurrence (by index range or exact match index)
 * This replaces only the first exact match occurrence of `matchStr` optionally at start index.
 */
export function redactSpecific(originalText = "", matchObj = {}) {
  const { match, start, end } = matchObj;
  if (!match) return originalText;

  // If start/end provided, replace exactly that slice
  if (typeof start === "number" && typeof end === "number") {
    return originalText.slice(0, start) + "[REDACTED]" + originalText.slice(end);
  }

  // Fallback: replace the first occurrence of match string
  return originalText.replace(match, "[REDACTED]");
}
