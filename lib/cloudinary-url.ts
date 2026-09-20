export function extractPublicId(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }

  if (parsed.hostname !== "res.cloudinary.com") {
    return null;
  }

  const match = parsed.pathname.match(/\/upload\/(?:v\d+\/)?(.+)$/);
  if (!match) {
    return null;
  }

  return decodeURIComponent(match[1]).replace(/\.[^./]+$/, "");
}
