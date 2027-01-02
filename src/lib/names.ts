// Names for name-only accounts ("Start now" and invite links): what friends see in the group.
export const MAX_NAME = 60;

export function parseName(raw: unknown): { name?: string; error?: string } {
  const name = String(raw ?? "").replace(/\s+/g, " ").trim();
  if (!name) return { error: "Please enter your name." };
  if (name.length > MAX_NAME) return { error: `That name is too long (${MAX_NAME} characters at most).` };
  return { name };
}

// The letter in a name's round picture. A whole character: charAt(0) took half an emoji ("🏖️ Trip" showed a broken sign).
// A flag is two signs that belong together, so the browser's own way of taking text apart comes first.
const pieces = typeof Intl.Segmenter === "function" ? new Intl.Segmenter("en", { granularity: "grapheme" }) : null;
export const initial = (name: string) =>
  ((pieces ? pieces.segment(name.trim())[Symbol.iterator]().next().value?.segment : [...name.trim()][0]) ?? "").toUpperCase();
