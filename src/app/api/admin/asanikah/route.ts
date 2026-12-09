import { NextRequest, NextResponse } from "next/server";
import { denied, requireAsanikahDesk } from "@/lib/social-access";
import { loadAsanikahDesk, updateRishta } from "@/lib/asanikah-desk";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/* Asanikah (Pakistan page) rishta desk. Admins, workers with "Manage social media" and the "asanikah" account
   (Saqib) all see and update everything; for Saqib, phone numbers and emails are hidden (lib/asanikah-desk.ts). */
export async function GET(req: NextRequest) {
  const actor = await requireAsanikahDesk(req.headers.get("authorization")).catch(denied);
  if (!actor) return denied(); if (actor instanceof NextResponse) return actor;
  const since = Date.parse(req.nextUrl.searchParams.get("since") ?? "");
  return NextResponse.json({ ...(await loadAsanikahDesk(actor.scope, Number.isFinite(since) ? new Date(since) : undefined)), me: actor.name });
}

/* Record what a person did on a rishta: new status + a note. That person then handles it, not the bot. */
export async function POST(req: NextRequest) {
  const actor = await requireAsanikahDesk(req.headers.get("authorization")).catch(denied);
  if (!actor) return denied(); if (actor instanceof NextResponse) return actor;
  const body = await req.json().catch(() => null) as { id?: unknown; status?: unknown; note?: unknown; toldAsker?: unknown; toldOwner?: unknown } | null;
  if (!body || typeof body.id !== "string" || typeof body.status !== "string" || typeof body.note !== "string") {
    return NextResponse.json({ error: "id, status and note are required" }, { status: 400 });
  }
  try {
    await updateRishta(body.id, { status: body.status, note: body.note.slice(0, 2000), toldAsker: body.toldAsker === true, toldOwner: body.toldOwner === true }, actor);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
