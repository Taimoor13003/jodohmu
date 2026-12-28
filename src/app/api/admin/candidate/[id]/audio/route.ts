import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { authenticateTeam, canManageCandidate } from "@/lib/team-access";
import { MAX_AUDIO_BYTES, MAX_AUDIO_CLIPS, readAudioClips, type EnglishAudioClip } from "@/lib/english-audio";
import { deleteAudio, uploadAudio } from "@/lib/english-audio-server";

const AUDIO_NAME = /\.(opus|ogg|oga|m4a|mp3|wav|aac|amr|mp4|webm)$/i;

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

/** Adds one English recording to a profile. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await authenticateTeam(req.headers.get("authorization"));
  if (!actor) return fail("Unauthorized", 401);
  if (!(await canManageCandidate(actor, id))) return fail("Forbidden", 403);

  try {
    const file = (await req.formData()).get("file");
    if (!(file instanceof File)) return fail("No file provided", 400);
    // Browsers often report no type at all for WhatsApp's .opus files, so the name counts too.
    if (!file.type.startsWith("audio/") && !AUDIO_NAME.test(file.name)) return fail("That isn't an audio file", 400);
    if (file.size > MAX_AUDIO_BYTES) return fail("Audio file is too large (max 4 MB)", 400);

    const ref = adminDb().collection("candidate_intake").doc(id);
    const before = await ref.get();
    if (!before.exists) return fail("Profile not found", 404);
    if (readAudioClips(before.data()).length >= MAX_AUDIO_CLIPS) return fail(`Max ${MAX_AUDIO_CLIPS} recordings`, 400);

    const uploaded = await uploadAudio(Buffer.from(await file.arrayBuffer()), id);
    const clip: EnglishAudioClip = {
      id: crypto.randomBytes(8).toString("hex"),
      ...uploaded,
      addedAt: new Date().toISOString(),
      addedByName: actor.name,
    };
    try {
      const clips = await adminDb().runTransaction(async tx => {
        const next = [...readAudioClips((await tx.get(ref)).data()), clip];
        if (next.length > MAX_AUDIO_CLIPS) throw new Error(`Max ${MAX_AUDIO_CLIPS} recordings`);
        tx.update(ref, { englishAudio: next });
        return next;
      });
      return NextResponse.json({ clips });
    } catch (err) {
      await deleteAudio(uploaded.publicId).catch(() => {});
      throw err;
    }
  } catch (err) {
    console.error("audio upload error", err);
    return fail(err instanceof Error ? err.message : "Upload failed", 500);
  }
}
