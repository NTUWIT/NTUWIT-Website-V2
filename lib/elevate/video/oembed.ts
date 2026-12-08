/**
 * Confirms a video exists and allows embedding, via the provider's oEmbed
 * endpoint. YouTube answers 401 when embedding is disabled and 404 when the
 * video is gone; both mean "link out instead".
 */
export type Embed = { title: string; thumbnail?: string; durationSec?: number; videoId?: string };

export function youtubeId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname === "youtu.be") return u.pathname.slice(1) || null;
    if (/(^|\.)youtube(-nocookie)?\.com$/.test(u.hostname)) {
      return u.searchParams.get("v") ?? u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{6,})/)?.[1] ?? null;
    }
  } catch {}
  return null;
}

export async function oembed(url: string): Promise<Embed | null> {
  const yt = youtubeId(url);
  const endpoint = yt
    ? `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${yt}`)}`
    : /vimeo\.com/.test(url) ? `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(url)}`
    : null;
  if (!endpoint) return null;
  const res = await fetch(endpoint, { signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (!res?.ok) return null;
  const j = (await res.json()) as { title?: string; thumbnail_url?: string; duration?: number };
  // ponytail: YouTube oEmbed has no duration; the authored durationSec stands until the player reports one.
  return { title: j.title ?? "", thumbnail: j.thumbnail_url, durationSec: j.duration, videoId: yt ?? undefined };
}
