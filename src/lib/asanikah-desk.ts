import { adminDb } from "@/lib/firebase-admin";
import { FieldValue, Timestamp } from "firebase-admin/firestore";

/* Asanikah (Pakistan page) desk data: every rishta between two profiles with its dated timeline
   (collection "asanikah_rishtas", written by the inbox bot's rishta helper), and every profile posted. */

type Ts = FirebaseFirestore.Timestamp | null | undefined;
const iso = (t: Ts) => (t && typeof t.toDate === "function" ? t.toDate().toISOString() : null);

/* Rishta statuses, as the inbox bot's tracker (~/.claude/asanikah-inbox/rishta.mjs) writes them. Keep the two in step. */
export const RISHTA_STATUSES = ["team_review", "requested", "waiting_profile", "team_declined", "sent", "reminded", "owner_yes", "both_yes", "connected", "owner_no", "asker_no", "no_answer", "blocked", "unreachable"] as const;
const CLOSED = ["team_declined", "connected", "owner_no", "asker_no", "no_answer", "blocked", "unreachable"];
const REVIEW = ["team_review", "requested", "waiting_profile"];
const H = 3600e3;

type RishtaDoc = FirebaseFirestore.DocumentData;
const tsDate = (t: Ts) => (t && typeof t.toDate === "function" ? t.toDate() : null);

/* What a person must do next on a rishta a human handles (the bot leaves those alone), and when. */
export function humanNextAction(r: RishtaDoc): { what: string; due: Date | null } | null {
  const st = r.status as string;
  const toldAsker = r.askerToldStatus === st, toldOwner = r.ownerToldStatus === st;
  const pair = `${r.askerCode || r.askerName || "asker"} → ${r.targetCode}`;
  const at = (k: string) => tsDate(r[k]) ?? tsDate(r.updatedAt) ?? new Date();
  switch (st) {
    case "team_review": case "requested":
      return { what: `Check the kufu of ${pair}, then send the rishta to the owner or decline it`, due: at("createdAt") };
    case "waiting_profile":
      return r.askerCode
        ? { what: `Asker's profile ${r.askerCode} is live: check the kufu → ${r.targetCode}, then send or decline`, due: at("updatedAt") }
        : { what: `Asker has no profile yet: get their details posted first, then review ${r.targetCode}`, due: null };
    case "team_declined":
      return toldAsker ? null : { what: `Tell the asker why ${r.targetCode} was not sent`, due: at("updatedAt") };
    case "sent":
      return { what: `If the owner of ${r.targetCode} hasn't answered: remind them once and tell the asker you reminded`, due: new Date(at("sentAt").getTime() + 24 * H) };
    case "reminded":
      return { what: `Still no answer after the reminder: tell the asker kindly they seem not interested now, suggest other codes → No answer`, due: new Date(at("remindedAt").getTime() + 48 * H) };
    case "owner_yes":
      return !toldAsker
        ? { what: `Owner of ${r.targetCode} said YES: tell the asker and ask if they want to go ahead`, due: at("updatedAt") }
        : { what: `Waiting for the asker's yes/no on ${r.targetCode}: remind them if quiet`, due: new Date(at("updatedAt").getTime() + 24 * H) };
    case "both_yes":
      return { what: `BOTH YES ${pair}: ask Taimoor to share the numbers`, due: at("updatedAt") };
    default:
      if (CLOSED.includes(st) && st !== "connected" && st !== "asker_no" && !toldAsker) return { what: `Tell the asker the result for ${r.targetCode}`, due: at("updatedAt") };
      if (st === "asker_no" && !toldOwner) return { what: `Tell the owner of ${r.targetCode} the asker withdrew`, due: at("updatedAt") };
      return null;
  }
}

/* A rishta needs a follow-up while it is still open or someone still has to be told the result. */
const needsFollowUp = (r: RishtaDoc) => REVIEW.includes(r.status) || humanNextAction(r) !== null;

/* A person records what they did on a rishta from the desk. From then on that person handles it and
   the inbox bot sends nothing about it (rishta.mjs skips rishtas with a human handler). */
export async function updateRishta(id: string, input: { status: string; note: string; toldAsker?: boolean; toldOwner?: boolean }, actor: { name: string }) {
  const ref = adminDb().collection("asanikah_rishtas").doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("No such rishta");
  const prev = snap.data()!;
  const st = input.status === "-" ? (prev.status as string) : input.status;
  if (!(RISHTA_STATUSES as readonly string[]).includes(st)) throw new Error("Unknown status");
  const note = input.note.trim();
  if (!note) throw new Error("Write what you did");
  const now = Timestamp.now();
  const upd: Record<string, unknown> = { status: st, updatedAt: now, syncedAt: FieldValue.serverTimestamp(), handler: (prev.handler && prev.handler !== "bot") ? prev.handler : actor.name };
  if (st === "sent" && prev.status !== "sent") upd.sentAt = now;
  if (st === "reminded" && prev.status !== "reminded") upd.remindedAt = now;
  if (REVIEW.includes(prev.status) && !REVIEW.includes(st)) {
    upd.reviewedAt = now; upd.reviewedBy = actor.name; upd.reviewDecision = st === "team_declined" ? "declined" : st === "sent" ? "sent" : st;
  }
  if (input.toldAsker) upd.askerToldStatus = st;
  if (input.toldOwner) upd.ownerToldStatus = st;
  await ref.set({ ...upd, events: FieldValue.arrayUnion({ at: now, by: actor.name, status: st, text: note }) }, { merge: true });
  const after = (await ref.get()).data()!;
  const n = humanNextAction(after);
  await ref.update({
    nextAction: n ? `${after.handler}: ${n.what}` : null,
    nextActionAt: n?.due ? Timestamp.fromDate(n.due) : null,
    open: Boolean(n), nextActionBy: n ? "team" : null,
  });
}

/* Match suggestions, women first (Dec 19 2026): one doc per woman in "asanikah_suggestions" (id = her code), with up
   to 3 men picked for her kufu by ~/.claude/asanikah-inbox/suggest.mjs. The team offers them to her family, then
   to the man, and records each step here. Nothing is sent automatically. */
export const SUGGESTION_STATUSES = ["suggested", "offered", "she_yes", "she_no", "he_yes", "he_no", "connected", "skip"] as const;
export async function updateSuggestion(woman: string, man: string, input: { status: string; note: string }, actor: { name: string }) {
  if (!(SUGGESTION_STATUSES as readonly string[]).includes(input.status)) throw new Error("Unknown status");
  const note = input.note.trim();
  const ref = adminDb().collection("asanikah_suggestions").doc(woman);
  await adminDb().runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new Error("No suggestions for " + woman);
    const men = ((snap.data()!.men as Record<string, unknown>[]) || []).map(m => ({ ...m }));
    const i = men.findIndex(m => m.code === man);
    if (i < 0) throw new Error(`${man} is not suggested for ${woman}`);
    const now = Timestamp.now();
    men[i].status = input.status;
    men[i].updatedAt = now;
    men[i].events = [...((men[i].events as unknown[]) || []), { at: now, by: actor.name, status: input.status, text: note }];
    tx.update(ref, { men, updatedAt: now, syncedAt: FieldValue.serverTimestamp() });
  });
}

/* QUOTA (Dec 9 2026): a full load reads every rishta, chat, posted profile and its lead (~600 reads). The desk
   refreshes every 5 minutes and whenever its tab comes back into view, so after the first load it passes `since`
   and gets only what changed: rishtas by syncedAt (updatedAt can be back-dated), chats by syncedAt (both set on every write by the bot and the
   desk), posts by updatedAt. A lead's own details edited elsewhere show on the next full load. */
export async function loadAsanikahDesk(scope: "all" | "rishta" = "all", since?: Date) {
  const db = adminDb();
  const syncedAt = new Date().toISOString();
  /* Saqib ("rishta" scope) sees everything the admins see, except phone numbers and emails: only Taimoor shares
     numbers, after both families agree. */
  const mask = (t: string) => scope === "all" ? t : t
    // phone-shaped: 10+ digits, not inside a link (reel ids stay)
    .replace(/(^|[\s:(,;"'])(\+?\d[\d\s-]{8,}\d)(?=$|[\s,.;)"'])/g, (m, pre: string, num: string) => num.replace(/\D/g, "").length >= 10 ? `${pre}[number hidden]` : m)
    .replace(/(?<![/\w])[\w.+-]+@[\w-]+\.[\w.]+/g, "[email hidden]");

  const after = since ? Timestamp.fromMillis(since.getTime() - 15_000) : null;
  const [rishtaSnap, postSnap, chatSnap, suggestionSnap] = await Promise.all(after ? [
    db.collection("asanikah_rishtas").where("syncedAt", ">", after).get(),
    db.collection("social_posts").where("updatedAt", ">", after).get(),
    db.collection("asanikah_chats").where("syncedAt", ">", after).get(),
    db.collection("asanikah_suggestions").where("syncedAt", ">", after).get(),
  ] : [
    db.collection("asanikah_rishtas").get(),
    db.collection("social_posts").where("code", ">=", "AN-").where("code", "<", "AN.").get(),
    db.collection("asanikah_chats").get(),
    db.collection("asanikah_suggestions").get(),
  ]);

  const suggestions = suggestionSnap.docs.map(d => {
    const s = d.data();
    return {
      womanCode: d.id,
      options: (s.options as number) || 0,
      updatedAt: iso(s.updatedAt),
      men: ((s.men as Record<string, unknown>[]) || []).map(m => ({
        code: String(m.code || ""), kufu: String(m.kufu || ""), why: String(m.why || ""), flags: String(m.flags || ""),
        status: String(m.status || "suggested"), updatedAt: iso(m.updatedAt as Ts) ?? iso(m.addedAt as Ts),
        events: ((m.events as { at: Ts; by: string; status: string; text: string }[]) || []).map(e => ({ at: iso(e.at), by: e.by, status: e.status, text: mask(String(e.text || "")) })),
      })),
    };
  });

  // every rishta comes back (the history); the rishta-only view works on the ones that still need a follow-up
  const rishtas = rishtaSnap.docs.map(d => {
    const r = d.data();
    return {
      id: d.id,
      askerCode: (r.askerCode as string) || "",
      askerName: (r.askerName as string) || "",
      askerSummary: (r.askerSummary as string) || "",
      askerLink: (r.askerLink as string) || "",
      askerLeadId: (r.askerLeadId as string) || "",
      targetCode: (r.targetCode as string) || "",
      ownerName: (r.ownerName as string) || "",
      targetSummary: (r.targetSummary as string) || "",
      targetLink: (r.targetLink as string) || "",
      ownerLeadId: (r.ownerLeadId as string) || "",
      status: (r.status as string) || "requested",
      followUp: needsFollowUp(r),
      handler: (r.handler as string) || null,
      askerTold: r.askerToldStatus === r.status,
      ownerTold: r.ownerToldStatus === r.status,
      kufu: (r.kufu as string) || null,
      kufuNote: (r.kufuNote as string) || null,
      reviewedAt: iso(r.reviewedAt),
      reviewedBy: (r.reviewedBy as string) || null,
      reviewDecision: (r.reviewDecision as string) || null,
      reviewNote: (r.reviewNote as string) || null,
      nextAction: (r.nextAction as string) || null,
      nextActionAt: iso(r.nextActionAt),
      createdAt: iso(r.createdAt),
      updatedAt: iso(r.updatedAt),
      sentAt: iso(r.sentAt),
      events: ((r.events as { at: Ts; by: string; status: string; text: string }[]) || [])
        .map(e => ({ at: iso(e.at), by: e.by, status: e.status, text: mask(String(e.text || "")) }))
        .sort((a, b) => String(a.at).localeCompare(String(b.at))),
    };
  });

  // every posted profile (public posts anyway), so Saqib can look up any code a client writes and open its Instagram
  const profiles = postSnap.docs
    .map(d => {
      const p = d.data();
      if (!String(p.code || "").startsWith("AN-")) return null;
      if (!p.permalink && !p.fbPermalink) return null;
      const lines = String(p.caption || "").split("\n").map((l: string) => l.trim()).filter(Boolean);
      const i = lines.findIndex((l: string) => l.startsWith("Rishta ·"));
      const summary = i < 0 ? "" : lines.slice(i, i + 3).filter((l: string) => !l.startsWith("Profile ")).join(" · ").replace(/^Rishta · /, "");
      return {
        code: p.code as string,
        leadId: String(p.candidateId || d.id).replace(/^lead:/, "").replace(/_asanikah$/, ""),
        summary,
        caption: String(p.caption || ""),
        link: (p.permalink || p.fbPermalink) as string,
        igLink: (p.permalink as string) || "",
        fbLink: (p.fbPermalink as string) || "",
        publishedAt: iso(p.publishedAt) ?? iso(p.createdAt),
        igOk: Boolean(p.permalink),
        fbOk: Boolean(p.fbPermalink),
        storyOk: p.storyStatus === "published",
        // the rishta is done (lib/asanikah-done.tsx): nobody is offered this person any more
        done: p.doneAt ? {
          at: iso(p.doneAt), by: (p.doneBy as string) || "", igHidden: p.doneIgHidden === true, fbHidden: p.doneFbHidden === true, familyOk: p.doneFamilyOk === true,
          posterStatus: (p.donePosterStatus as string) || null, posterLink: (p.donePosterLink as string) || null,
        } : null,
      };
    })
    .filter((p): p is NonNullable<typeof p> => p !== null);

  // the chat name behind each profile (internal; never shown publicly)
  const refs = profiles.map(p => db.collection("calldesk_contacts").doc(p.leadId));
  const contacts = refs.length ? await db.getAll(...refs) : [];
  // + what the person gave us (the lead's details and basics). Numbers and emails are masked for Saqib (see mask).
  const byId = new Map(contacts.map(c => [c.id, c.data() ?? {}]));
  const named = profiles.map(p => {
    const c = byId.get(p.leadId) as Record<string, unknown>;
    const pr = (c.profile ?? {}) as Record<string, unknown>;
    return {
      ...p,
      name: (c.name as string) || "",
      city: (c.city as string) || "",
      gender: (pr.gender as string) || "",
      age: typeof pr.age === "number" ? pr.age : null,
      religion: (pr.religion as string) || "",
      education: (pr.education as string) || "",
      ethnicity: (pr.ethnicity as string) || "",
      details: mask(String(c.details || "")),
      social: mask((c.link as string) || ""),
      phone: scope === "all" ? ((c.phone as string) || "") : "",
      email: scope === "all" ? ((c.email as string) || "") : "",
    };
  });

  // every inbox conversation (Messenger + Instagram), synced from Business Suite: who is waiting for what
  // (Saqib sees every chat, like the admins; numbers and emails in the texts are hidden for him)
  const chats = chatSnap.docs.map(d => {
    const c = d.data();
    return {
      id: d.id,
      name: (c.name as string) || "",
      platform: (c.platform as string) || "",
      threadUrl: (c.threadUrl as string) || "",
      leadId: scope === "all" ? (c.leadId as string) || "" : "",
      handler: (c.handler as string) || null,
      leadName: (c.leadName as string) || "",
      code: (c.code as string) || "",
      reel: (c.reel as string) || "",
      stage: (c.stage as string) || "new",
      waitingOn: (c.waitingOn as string) || "none",
      waitingWhat: mask((c.waitingWhat as string) || ""),
      nextStep: mask((c.nextStep as string) || ""),
      lastFrom: (c.lastFrom as string) || "",
      lastAt: iso(c.lastAt), lastText: mask((c.lastText as string) || ""),
      lastClientAt: iso(c.lastClientAt), lastClientText: mask((c.lastClientText as string) || ""),
      lastOurAt: iso(c.lastOurAt), lastOurText: mask((c.lastOurText as string) || ""),
      firstAt: iso(c.firstAt),
      clientMsgs: (c.clientMsgs as number) || 0, ourMsgs: (c.ourMsgs as number) || 0,
      clientVoice: (c.clientVoice as number) || 0, clientImages: (c.clientImages as number) || 0,
      rishtasAsked: (c.rishtasAsked as { code: string; status: string }[]) || [],
      rishtasReceived: (c.rishtasReceived as { code: string; status: string }[]) || [],
      transcript: ((c.transcript as { s: string; at: Ts; t: string }[]) || []).map(m => ({ s: m.s, at: iso(m.at), t: mask(m.t || "") })),
      syncedAt: iso(c.syncedAt),
    };
  });

  return { scope, rishtas, profiles: named, chats, suggestions, now: new Date().toISOString(), syncedAt, incremental: Boolean(after) };
}
