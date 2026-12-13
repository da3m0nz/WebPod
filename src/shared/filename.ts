/**
 * A file name the downloads API accepts: no path or reserved characters, no
 * invisible format characters (Chrome refuses names with ZWNJ, bidi marks
 * and the like, so half-spaces become ordinary spaces), no leading or
 * trailing dots and spaces.
 */
export function safeFileName(title: string, extension: string, fallback = 'webpod'): string {
  const base = title
    .replace(/[​-‏‪-‮⁠-⁯﻿]/g, ' ')
    .replace(/[\\/:*?"<>|~\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .slice(0, 80)
    .trim();
  return `${base || fallback}.${extension}`;
}
