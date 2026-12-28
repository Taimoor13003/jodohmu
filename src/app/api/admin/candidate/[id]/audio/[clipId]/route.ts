import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { authenticateTeam, canManageCandidate } from "@/lib/team-access";
import { readAudioClips } from "@/lib/english-audio";
import { deleteAudio, streamAudio } from "@/lib/english-audio-server";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string; clipId: string }> };

/** Playback for the team. */
export async function GET(req: NextRequest, { params }: Ctx) {
  const { id, clipId } = await params;
  const actor = await authenticateTeam(req.headers.get("authorization"));
  if (!actor || (actor.role !== "admin" && actor.role !== "worker")) return new NextResponse("Forbidden", { status: 403 });
  try {
    const snap = await adminDb().collection("candidate_intake").doc(id).get();
    const clip = readAudioClips(snap.data()).find(c => c.id === clipId);
    return clip ? await streamAudio(req, clip) : new NextResponse("Not found", { status: 404 });
  } catch (err) {
    console.error("audio playback error", err);
    return new NextResponse("Audio unavailable", { status: 500 });
  }
}

/** Removes a recording from the profile, every link showing it, and storage. */
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const { id, clipId } = await params;
  const actor = await authenticateTeam(req.headers.get("authorization"));
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await canManageCandidate(actor, id))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  try {
    const ref = adminDb().collection("candidate_intake").doc(id);
    const { removed, clips } = await adminDb().runTransaction(async tx => {
      const current = readAudioClips((await tx.get(ref)).data());
      const next = current.filter(c => c.id !== clipId);
      const gone = current.find(c => c.id === clipId);
      if (gone) tx.update(ref, { englishAudio: next });
      return { removed: gone, clips: next };
    });
    if (removed) await deleteAudio(removed.publicId).catch(err => console.error("audio file delete failed", err));
    return NextResponse.json({ clips });
  } catch (err) {
    console.error("audio delete error", err);
    return NextResponse.json({ error: "Delete failed" }, { status: 500 });
  }
}
