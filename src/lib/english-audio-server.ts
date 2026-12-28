import { NextRequest, NextResponse } from "next/server";
import cloudinary from "@/lib/cloudinary";
import type { EnglishAudioClip } from "@/lib/english-audio";

/** Cloudinary files audio under its "video" resource type. "authenticated" files need a signed URL. */
const ASSET = { resource_type: "video", type: "authenticated" } as const;

/** Stored as MP3 whatever came in: WhatsApp's own .opus format doesn't play on many iPhones. */
export function uploadAudio(buffer: Buffer, candidateId: string): Promise<{ publicId: string; seconds: number }> {
  return new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream({ ...ASSET, folder: `candidates/${candidateId}/audio`, format: "mp3" }, (error, result) => {
        if (error || !result) return reject(error ?? new Error("Upload failed"));
        resolve({ publicId: result.public_id, seconds: Math.round(Number(result.duration) || 0) });
      })
      .end(buffer);
  });
}

export async function deleteAudio(publicId: string): Promise<void> {
  await cloudinary.uploader.destroy(publicId, { ...ASSET, invalidate: true });
}

/**
 * Streams a clip through our server so its Cloudinary address never reaches
 * the browser. Range requests are passed on: iPhones won't play audio without them.
 */
export async function streamAudio(req: NextRequest, clip: EnglishAudioClip): Promise<NextResponse> {
  const range = req.headers.get("range");
  const upstream = await fetch(cloudinary.url(clip.publicId, { ...ASSET, format: "mp3", sign_url: true, secure: true }), {
    cache: "no-store",
    headers: range ? { Range: range } : {},
  });
  if (!upstream.ok || !upstream.body) {
    console.error("audio upstream failed", upstream.status);
    return new NextResponse("Audio unavailable", { status: 502 });
  }
  const headers = new Headers({
    "Content-Type": "audio/mpeg",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store, max-age=0",
    "X-Robots-Tag": "noindex, nofollow",
    "Content-Disposition": "inline",
  });
  for (const name of ["content-length", "content-range"]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new NextResponse(upstream.body, { status: upstream.status, headers });
}
