/** The hero setting holds one image URL, or a JSON list of URLs for the lenticular card. */
export function parseFrames(value?: string | null): string[] {
  if (!value) return [];
  if (value.trim().startsWith('[')) {
    try {
      const list = JSON.parse(value);
      if (Array.isArray(list)) return list.filter((u) => typeof u === 'string' && u);
    } catch {
      /* fall through to a single URL */
    }
  }
  return [value];
}

export function serializeFrames(frames: string[]): string {
  return frames.length === 1 ? frames[0] : JSON.stringify(frames);
}
