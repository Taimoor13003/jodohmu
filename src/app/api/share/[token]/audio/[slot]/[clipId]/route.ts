import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { readAudioClips } from "@/lib/english-audio";
import { streamAudio } from "@/lib/english-audio-server";
import { SHARES_COLLECTION, evaluateShare, readShare, sessionCookieName, verifySession } from "@/lib/shares";

export const dynamic = "force-dynamic";

/**
 * Audio proxy, under the same rules as photos: only inside a live viewing
 * session, only for an audience allowed to hear it, only while the link is active.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string; slot: string; clipId: string }> },
) {
  const { token, slot, clipId } = await params;
  const now = Date.now();
  if (!/^\d$/.test(slot)) return new NextResponse("Not found", { status: 404 });

  try {
    const claims = verifySession(token, req.cookies.get(sessionCookieName(token))?.value, now);
    if (!claims) return new NextResponse("Forbidden", { status: 403 });

    const snap = await adminDb().collection(SHARES_COLLECTION).doc(token).get();
    if (!snap.exists) return new NextResponse("Not found", { status: 404 });
    const share = readShare(snap.data()!);
    if (evaluateShare(share, now, true) !== "active") return new NextResponse("Gone", { status: 410 });
    if (!share.audiences[claims.tier].showAudio) return new NextResponse("Forbidden", { status: 403 });

    const candidateId = share.candidateIds[Number(slot)];
    if (!candidateId) return new NextResponse("Not found", { status: 404 });
    const candidate = await adminDb().collection("candidate_intake").doc(candidateId).get();
    const clip = readAudioClips(candidate.data()).find(c => c.id === clipId);
    return clip ? await streamAudio(req, clip) : new NextResponse("Not found", { status: 404 });
  } catch (err) {
    console.error("share audio error", err);
    return new NextResponse("Audio unavailable", { status: 500 });
  }
}
