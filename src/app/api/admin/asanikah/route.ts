import { NextRequest, NextResponse } from "next/server";
import { requireAsanikahDesk } from "@/lib/social-access";
import { loadAsanikahDesk, updateRishta } from "@/lib/asanikah-desk";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/* Asanikah (Pakistan page) rishta desk. Admins and workers with "Manage social media" see everything;
   an "asanikah" account (Saqib) works the rishtas that need a follow-up (plus those people's chats) and can read
   the history of every rishta. */
export async function GET(req: NextRequest) {
  const actor = await requireAsanikahDesk(req.headers.get("authorization"));
  if (!actor) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return NextResponse.json({ ...(await loadAsanikahDesk(actor.scope)), me: actor.name });
}

/* Record what a person did on a rishta: new status + a note. That person then handles it, not the bot. */
export async function POST(req: NextRequest) {
  const actor = await requireAsanikahDesk(req.headers.get("authorization"));
  if (!actor) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = await req.json().catch(() => null) as { id?: unknown; status?: unknown; note?: unknown; toldAsker?: unknown; toldOwner?: unknown } | null;
  if (!body || typeof body.id !== "string" || typeof body.status !== "string" || typeof body.note !== "string") {
    return NextResponse.json({ error: "id, status and note are required" }, { status: 400 });
  }
  if (actor.scope === "rishta") {
    // the rishta-only view may only update rishtas that still need a follow-up (closed ones are history)
    const { rishtas } = await loadAsanikahDesk("rishta");
    if (!rishtas.some(r => r.id === body.id && r.followUp)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    await updateRishta(body.id, { status: body.status, note: body.note.slice(0, 2000), toldAsker: body.toldAsker === true, toldOwner: body.toldOwner === true }, actor);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
