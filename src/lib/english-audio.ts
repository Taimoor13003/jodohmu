/* English voice recordings on a profile. Shared by client and server; no server-only imports. */

export interface EnglishAudioClip {
  id: string;
  /** Cloudinary public id of a private (authenticated) file; useless without our signature. */
  publicId: string;
  seconds: number;
  addedAt: string;
  addedByName: string;
}

export const MAX_AUDIO_CLIPS = 5;
/** Vercel refuses request bodies over 4.5 MB. A WhatsApp voice note is roughly 1 MB per 8 minutes. */
export const MAX_AUDIO_BYTES = 4 * 1024 * 1024;
export const AUDIO_ACCEPT = "audio/*,.opus,.ogg,.m4a,.mp3,.wav,.aac";

const CLIP_ID = /^[a-f0-9]{16}$/;

/** Reads the stored clips defensively, dropping anything malformed. */
export function readAudioClips(candidate: Record<string, unknown> | undefined): EnglishAudioClip[] {
  const stored = candidate?.englishAudio;
  if (!Array.isArray(stored)) return [];
  return stored.filter(
    (c): c is EnglishAudioClip =>
      !!c && typeof c === "object" && typeof c.id === "string" && CLIP_ID.test(c.id) && typeof c.publicId === "string",
  );
}

export function formatClock(seconds: number): string {
  const s = Number.isFinite(seconds) ? Math.max(0, Math.round(seconds)) : 0;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
