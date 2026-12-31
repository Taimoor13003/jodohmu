import { NextRequest, NextResponse } from "next/server";
import { denied, requireAsanikahDesk } from "@/lib/social-access";
import { loadAsanikahDesk, updateRishta, updateSuggestion } from "@/lib/asanikah-desk";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/* Asanikah (Pakistan page) rishta desk. Admins, workers with "Manage social media" and the "asanikah" account
   (Saqib) all see and update everything; for Saqib, phone numbers and emails are hidden (lib/asanikah-desk.ts). */
export async function GET(req: NextRequest) {
  // QUOTA (Dec 10 2026): a tab still running the Dec 8 page reloaded the whole desk every 2 minutes (~800 reads each,
  // 400/min). Only the current page sends v=2; anything older is told to reload, before any read is made.
  if (req.nextUrl.searchParams.get("v") !== "2") {
    return NextResponse.json({ error: "This page is out of date. Please reload it (refresh the browser) to keep using the desk." }, { status: 409 });
  }
  const actor = await requireAsanikahDesk(req.headers.get("authorization")).catch(denied);
  if (!actor) return denied(); if (actor instanceof NextResponse) return actor;
  const since = Date.parse(req.nextUrl.searchParams.get("since") ?? "");
  return NextResponse.json({ ...(await loadAsanikahDesk(actor.scope, Number.isFinite(since) ? new Date(since) : undefined)), me: actor.name });
}

/* Record what a person did on a rishta: new status + a note. That person then handles it, not the bot. */
export async function POST(req: NextRequest) {
  const actor = await requireAsanikahDesk(req.headers.get("authorization")).catch(denied);
  if (!actor) return denied(); if (actor instanceof NextResponse) return actor;
  const raw = await req.json().catch(() => null) as Record<string, unknown> | null;
  // a match suggestion (Matches tab): what happened when the team offered man → woman
  if (raw?.kind === "suggestion") {
    if (typeof raw.woman !== "string" || typeof raw.man !== "string" || typeof raw.status !== "string") {
      return NextResponse.json({ error: "woman, man and status are required" }, { status: 400 });
    }
    try {
      await updateSuggestion(raw.woman, raw.man, { status: raw.status, note: typeof raw.note === "string" ? raw.note.slice(0, 2000) : "" }, actor);
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  }
  const body = raw as { id?: unknown; status?: unknown; note?: unknown; toldAsker?: unknown; toldOwner?: unknown } | null;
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
