import { NextRequest, NextResponse } from "next/server";
import { denied, requireAsanikahDesk } from "@/lib/social-access";
import { PostError, errorText } from "@/lib/social-server";
import { donePreview, finishDone, markDone, postDone, undoDone } from "@/lib/asanikah-done";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/* POST { action, code, … } for a finished rishta on @asanikah.pk
   preview          the poster and its caption; nothing is saved or posted
   mark             the person is no longer available, plus what has been done so far (igHidden, fbHidden, familyOk)
   undo             available again
   post (caption)   publishes the poster. Admins and "Manage social media" only: Saqib prepares, they approve
   finish           continues a poster Instagram was still processing */
export async function POST(req: NextRequest) {
  const actor = await requireAsanikahDesk(req.headers.get("authorization")).catch(denied);
  if (!actor) return denied(); if (actor instanceof NextResponse) return actor;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
  try {
    switch (body.action) {
      case "preview": return NextResponse.json({ ...(await donePreview(code)), canPost: actor.scope === "all" });
      case "mark":
        await markDone(code, { igHidden: body.igHidden === true, fbHidden: body.fbHidden === true, familyOk: body.familyOk === true }, actor);
        return NextResponse.json({ ok: true });
      case "undo": await undoDone(code, actor); return NextResponse.json({ ok: true });
      case "post":
      case "finish":
        if (actor.scope !== "all") return NextResponse.json({ error: "Only an admin can publish the poster." }, { status: 403 });
        return NextResponse.json({ poster: body.action === "post" ? await postDone(code, typeof body.caption === "string" ? body.caption : "", actor) : await finishDone(code) });
      default: return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (e) {
    return NextResponse.json({ error: errorText(e) }, { status: e instanceof PostError ? e.status : 500 });
  }
}
