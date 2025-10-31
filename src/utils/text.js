/**
 * src/utils/text.js
 * Lightweight text helpers for PrivyDocs:
 *  - chunkText: split large text into smaller chunks for local model processing
 *  - estimateTokens: very rough token estimate used to decide when to chunk
 *
 * We keep this minimal and deterministic (no external libs).
 */

/**
 * Rough token estimator: counts words and estimates 1.33 tokens/word.
 * This is intentionally conservative and simple (not model-token-accurate).
 * @param {string} text
 * @returns {number}
 */
export function estimateTokens(text) {
  if (!text) return 0;
  const wordCount = text.trim().split(/\s+/).length;
  return Math.ceil(wordCount * 1.33);
}

/**
 * Chunk text into roughly `maxTokens` per chunk using sentence boundaries where possible.
 * - Tries to keep chunks at sentence boundaries for better model behavior.
 * - Falls back to splitting by words if needed.
 *
 * @param {string} text
 * @param {number} maxTokens
 * @returns {string[]}
 */
export function chunkText(text, maxTokens = 1500) {
  if (!text) return [];

  // Fast path: if small, return single chunk
  if (estimateTokens(text) <= maxTokens) return [text];

  // Split into sentences (basic heuristic)
  const sentences = text.match(/[^.!?]+[.!?]*/g) || [text];
  const chunks = [];
  let current = "";

  for (const s of sentences) {
    const candidate = (current + " " + s).trim();
    if (estimateTokens(candidate) <= maxTokens) {
      current = candidate;
    } else {
      // push current (if non-empty) and start new chunk
      if (current) chunks.push(current.trim());
      // If single sentence itself too big, break by words
      if (estimateTokens(s) > maxTokens) {
        const words = s.split(/\s+/);
        let part = "";
        for (const w of words) {
          const cand = (part + " " + w).trim();
          if (estimateTokens(cand) <= maxTokens) {
            part = cand;
          } else {
            if (part) chunks.push(part.trim());
            part = w;
          }
        }
        if (part) {
          current = part;
        } else current = "";
      } else {
        current = s;
      }
    }
  }

  if (current) chunks.push(current.trim());
  return chunks;
}
