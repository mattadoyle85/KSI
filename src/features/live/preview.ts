/**
 * A still preview image for a live stream, derived from its HLS playback URL.
 *
 * The backend streams via Cloudflare Stream, whose live playback URL looks like
 *   https://customer-<code>.cloudflarestream.com/<uid>/manifest/video.m3u8
 * Cloudflare serves a current-frame JPEG for the same input at
 *   https://customer-<code>.cloudflarestream.com/<uid>/thumbnails/thumbnail.jpg
 * A plain JPEG plays everywhere (including Chrome/Firefox, which can't play HLS
 * inline), so it's what the little Discover tiles show instead of a blank box.
 * Returns undefined for anything we can't derive, so callers fall back to a
 * placeholder.
 */
export function streamPreviewUrl(playbackUrl?: string | null): string | undefined {
  if (!playbackUrl) return undefined;
  const base = playbackUrl.split("/manifest/")[0];
  if (base && base !== playbackUrl && /cloudflarestream\.com/i.test(base)) {
    return `${base}/thumbnails/thumbnail.jpg?height=640`;
  }
  return undefined;
}
