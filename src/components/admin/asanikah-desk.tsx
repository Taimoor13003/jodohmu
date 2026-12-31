"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { auth } from "@/lib/firebase";
import { readDeskCache, writeDeskCache } from "@/lib/desk-cache";
import { useLanguage } from "@/context/LanguageContext";
import AsanikahDoneDialog from "@/components/admin/asanikah-done-dialog";
import { AlertTriangle, ArrowRight, CalendarDays, CheckCircle2, Clock, Hand, Heart, Inbox, MessageCircle, RefreshCw, Search, XCircle } from "lucide-react";

/* Asanikah (Pakistan page): every rishta between two profiles, what happened to it and what's next,
   plus a day-by-day record of who came and what was done. The inbox bot writes it; a person can record what they
   did on a rishta (Update), and from then on that person handles it and the bot leaves it alone.
   Scope "rishta" (Saqib's account): works the rishtas that need a follow-up (and those people's chats), reads the
   History of every rishta (who sent which rishta to whom, what happened, who did it), always in English. */

type Event = { at: string | null; by: string; status: string; text: string };
type Rishta = {
  id: string; askerCode: string; askerName: string; askerSummary: string; askerLink: string; askerLeadId: string;
  targetCode: string; ownerName: string; targetSummary: string; targetLink: string; ownerLeadId: string;
  status: string; followUp: boolean; handler: string | null; askerTold: boolean; ownerTold: boolean; kufu: string | null; kufuNote: string | null; reviewedAt?: string | null; reviewedBy?: string | null; reviewDecision?: string | null; reviewNote?: string | null; nextAction: string | null; nextActionAt: string | null;
  createdAt: string | null; updatedAt: string | null; sentAt: string | null; events: Event[];
};
type Profile = {
  code: string; leadId: string; name: string; summary: string; caption: string; link: string; igLink: string; fbLink: string; publishedAt: string | null; igOk: boolean; fbOk: boolean; storyOk: boolean;
  city: string; gender: string; age: number | null; religion: string; education: string; ethnicity: string; details: string; social: string; phone: string; email: string;
  // absent on a copy this browser kept from before "Rishta done" existed
  done?: { at: string | null; by: string; igHidden: boolean; fbHidden: boolean; familyOk: boolean; posterStatus: string | null; posterLink: string | null } | null;
};
type Chat = {
  id: string; name: string; platform: string; threadUrl: string; leadId: string; handler: string | null; leadName: string; code: string; reel: string;
  stage: string; waitingOn: string; waitingWhat: string; nextStep: string; lastFrom: string;
  lastAt: string | null; lastText: string; lastClientAt: string | null; lastClientText: string; lastOurAt: string | null; lastOurText: string;
  firstAt: string | null; clientMsgs: number; ourMsgs: number; clientVoice: number; clientImages: number;
  rishtasAsked: { code: string; status: string }[]; rishtasReceived: { code: string; status: string }[];
  transcript: { s: string; at: string | null; t: string }[]; syncedAt: string | null;
};
const STAGE: Record<string, { en: string; id: string; bg: string; fg: string }> = {
  new:        { en: "Just said hi",          id: "Baru menyapa",        bg: "#F1F5F9", fg: "#475569" },
  form_sent:  { en: "Form sent, no details", id: "Form dikirim",        bg: "#FEF3C7", fg: "#92400E" },
  details_in: { en: "Details in, not posted", id: "Data masuk, belum diposting", bg: "#FEE2E2", fg: "#991B1B" },
  live:       { en: "Profile live",          id: "Profil tayang",       bg: "#DCFCE7", fg: "#166534" },
  closed:     { en: "Closed",                id: "Selesai",             bg: "#E2E8F0", fg: "#334155" },
};
/* A person (Saqib) must answer: the bot left the chat for them. The bot also labels these "Human needed" in the Meta inbox. */
const humanNeeded = (c: Chat) => !!c.handler && c.handler !== "bot" && c.waitingOn === "us";
const GROUPS: { k: string; en: string; id: string; test: (c: Chat) => boolean }[] = [
  { k: "human", en: "Human needed", id: "Perlu manusia", test: humanNeeded },
  { k: "us", en: "Waiting for OUR reply (bot)", id: "Menunggu balasan kita (bot)", test: c => c.waitingOn === "us" && !humanNeeded(c) },
  { k: "details", en: "Details in, profile not posted", id: "Data masuk, belum diposting", test: c => c.waitingOn !== "us" && c.stage === "details_in" },
  { k: "client", en: "Waiting for the client", id: "Menunggu klien", test: c => c.waitingOn === "client" && c.stage !== "details_in" },
  { k: "rest", en: "Nothing pending", id: "Tidak ada yang tertunda", test: c => c.waitingOn === "none" && c.stage !== "details_in" },
];

const GREEN = "#0F3D33";

/* "an 2ynj", "AN-2YNJ", "2ynj" → "2YNJ"; look-alike characters folded so a mistyped code still finds the profile */
const codeKey = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^AN(?=[A-Z0-9]{4}$)/, "");
/* a search that is a code, not a 4-letter name like "Azam": starts with AN, or has a digit */
const looksLikeCode = (s: string) => codeKey(s).length === 4 && (/^\s*an\b|^\s*an[-\s]?[a-z0-9]{4}\s*$/i.test(s) || /\d/.test(s));
const fold = (s: string) => s.replace(/O/g, "0").replace(/[IL]/g, "1").replace(/S/g, "5").replace(/Z/g, "2").replace(/B/g, "8").replace(/G/g, "6");
const STATUS: Record<string, { en: string; id: string; bg: string; fg: string }> = {
  team_review:     { en: "Team to review kufu", id: "Tim cek kufu",        bg: "#FFEDD5", fg: "#9A3412" },
  requested:       { en: "Team to review kufu", id: "Tim cek kufu",        bg: "#FFEDD5", fg: "#9A3412" },
  team_declined:   { en: "Team didn't send",    id: "Tim tidak kirim",     bg: "#F1F5F9", fg: "#475569" },
  waiting_profile: { en: "Asker's profile first", id: "Tunggu profil",     bg: "#FEF3C7", fg: "#92400E" },
  sent:            { en: "Sent, waiting",       id: "Terkirim, menunggu",  bg: "#DBEAFE", fg: "#1E40AF" },
  reminded:        { en: "Reminded",            id: "Sudah diingatkan",    bg: "#E0E7FF", fg: "#3730A3" },
  owner_yes:       { en: "Owner interested",    id: "Pemilik tertarik",    bg: "#DCFCE7", fg: "#166534" },
  both_yes:        { en: "Both yes",            id: "Keduanya setuju",     bg: "#BBF7D0", fg: "#14532D" },
  connected:       { en: "Connected",           id: "Terhubung",           bg: "#D1FAE5", fg: "#065F46" },
  owner_no:        { en: "Owner declined",      id: "Pemilik menolak",     bg: "#F1F5F9", fg: "#475569" },
  asker_no:        { en: "Asker withdrew",      id: "Peminat mundur",      bg: "#F1F5F9", fg: "#475569" },
  no_answer:       { en: "No answer",           id: "Tidak dijawab",       bg: "#F1F5F9", fg: "#475569" },
  blocked:         { en: "Not allowed",         id: "Tidak diizinkan",     bg: "#FEE2E2", fg: "#991B1B" },
  unreachable:     { en: "Owner unreachable",   id: "Pemilik tak terjangkau", bg: "#FEE2E2", fg: "#991B1B" },
};
const OPEN = ["team_review", "requested", "waiting_profile", "sent", "reminded", "owner_yes", "both_yes"];
// what a person can record from the Update form, in the order work usually goes
const SET_STATUS = ["sent", "team_declined", "reminded", "owner_yes", "both_yes", "owner_no", "asker_no", "no_answer", "unreachable", "blocked", "connected", "team_review"];
type SuggestedMan = { code: string; kufu: string; why: string; flags: string; status: string; updatedAt: string | null; events: Event[] };
type Suggestion = { womanCode: string; options: number; updatedAt: string | null; men: SuggestedMan[] };
type DeskData = { scope: "all" | "rishta"; me: string; rishtas: Rishta[]; profiles: Profile[]; chats: Chat[]; suggestions: Suggestion[]; now: string };
/* Matches (women first, Dec 19 2026): each step the team takes when offering a man to a woman's family */
const SUGG: Record<string, { label: string; next: string; bg: string; fg: string }> = {
  suggested: { label: "To offer",            next: "Check the kufu, then show his reel to her family: \"we found this rishta for you, would you like to know more?\"", bg: "#FFEDD5", fg: "#9A3412" },
  offered:   { label: "Offered, waiting",    next: "Waiting for her family's answer. Remind once after 2 days.", bg: "#DBEAFE", fg: "#1E40AF" },
  she_yes:   { label: "She is interested",   next: "Message the man: a family is interested in him. Tell him the fee to go ahead.", bg: "#DCFCE7", fg: "#166534" },
  she_no:    { label: "She declined",        next: "", bg: "#F1F5F9", fg: "#475569" },
  he_yes:    { label: "Both yes",            next: "Both said yes: take the fee, then ask Taimoor to share the numbers.", bg: "#BBF7D0", fg: "#14532D" },
  he_no:     { label: "He declined",         next: "Tell her family kindly it didn't work out.", bg: "#F1F5F9", fg: "#475569" },
  connected: { label: "Connected",           next: "", bg: "#D1FAE5", fg: "#065F46" },
  skip:      { label: "Not a fit",           next: "", bg: "#F1F5F9", fg: "#475569" },
};
const SUGG_ORDER = ["suggested", "offered", "she_yes", "he_yes", "connected", "she_no", "he_no", "skip"];
/* one "▫️ Label: value" line of a posted caption */
const capField = (cap: string, re: RegExp) => { const l = cap.split("\n").map(x => x.trim()).find(x => re.test(x)); return l ? l.replace(/^▫️ [^:]+:\s*/, "") : ""; };
const lookingFor = (cap: string) => {
  const i = cap.indexOf("Looking for:"); if (i < 0) return "";
  return cap.slice(i + 12, cap.indexOf("Think it") > i ? cap.indexOf("Think it") : undefined).replace(/Want your rishta[\s\S]*/, "")
    .split("\n").map(l => l.replace(/^•\s*/, "").trim()).filter(Boolean).join(" · ");
};
// A full load (~600 reads) at most this often; in between, opening or refreshing the desk reads only what changed
const FULL_LOAD_MS = 6 * 60 * 60_000;
type Draft = { id: string; status: string; note: string; toldAsker: boolean; toldOwner: boolean };

const fmt = (iso: string | null) => iso ? new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
const dayKey = (iso: string | null) => iso ? new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }) : "";
const dayLabel = (key: string) => new Date(key + "T12:00:00+07:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
function ago(iso: string | null, now: number) {
  if (!iso) return "";
  const h = Math.round((now - new Date(iso).getTime()) / 3600e3);
  if (h < 1) return "now"; if (h < 48) return `${h}h`; return `${Math.round(h / 24)}d`;
}

export default function AsanikahDesk() {
  const { lang: uiLang } = useLanguage();
  const [data, setData] = useState<DeskData | null>(null);
  const rishtaOnly = data?.scope === "rishta";
  const lang = rishtaOnly ? "en" : uiLang; // Saqib reads English
  const t = (en: string, id: string) => (lang === "id" ? id : en);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"inbox" | "action" | "matches" | "rishtas" | "days" | "history" | "profiles">("inbox");
  const [sDraft, setSDraft] = useState<{ woman: string; man: string; status: string; note: string } | null>(null);
  const [mFilter, setMFilter] = useState("todo");
  const [doneCode, setDoneCode] = useState<string | null>(null);
  const [doneOnly, setDoneOnly] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [group, setGroup] = useState("us");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // After the first full load, refreshes ask only for what changed (QUOTA, Dec 9 2026: a full load is ~600 reads).
  // A full load still runs every 6 hours, to pick up a lead's details edited elsewhere.
  const synced = useRef<{ at: string; fullAt: number } | null>(null);
  const load = useCallback(async () => {
    const user = auth.currentUser; if (!user) return;
    setLoading(true); setError("");
    try {
      // First load on this visit: start from what this browser kept from the last visit (QUOTA, Dec 10 2026)
      if (!synced.current) {
        const cached = await readDeskCache<{ data: DeskData; synced: { at: string; fullAt: number } }>(`asanikah:${user.uid}`);
        // (a copy kept before the Matches tab existed has no suggestions: load everything once instead)
        if (cached && cached.data.suggestions && Date.now() - cached.synced.fullAt < FULL_LOAD_MS) {
          setData(prev => prev ?? cached.data);
          synced.current = cached.synced;
        }
      }
      const s = synced.current;
      const delta = s && Date.now() - s.fullAt < FULL_LOAD_MS;
      const res = await fetch(`/api/admin/asanikah?v=2${delta ? `&since=${encodeURIComponent(s.at)}` : ""}`, { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `HTTP ${res.status}`);
      const next = await res.json();
      synced.current = { at: next.syncedAt, fullAt: delta ? s.fullAt : Date.now() };
      const merge = <T,>(old: T[], fresh: T[], key: (x: T) => string) => {
        const byKey = new Map(fresh.map(x => [key(x), x]));
        return [...fresh.filter(x => !old.some(o => key(o) === key(x))), ...old.map(o => byKey.get(key(o)) ?? o)];
      };
      setData(prev => {
        if (delta && prev) {
          return { ...prev, now: next.now, me: next.me,
            rishtas: merge(prev.rishtas, next.rishtas as Rishta[], r => r.id),
            profiles: merge(prev.profiles, next.profiles as Profile[], p => p.code),
            chats: merge(prev.chats, next.chats as Chat[], c => c.id),
            suggestions: merge(prev.suggestions ?? [], (next.suggestions ?? []) as Suggestion[], x => x.womanCode) };
        }
        if (!prev && next.scope === "rishta") setTab("action"); if (!prev && next.chats.some(humanNeeded)) setGroup("human");
        return next;
      });
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    setLoading(false);
  }, []);
  // No automatic refresh (Taimoor, Dec 9 2026): loads when opened, when Refresh is pressed and after a save.
  // The 5-minute refresh and the reload on every tab switch used up the free Firestore quota.
  useEffect(() => { load(); }, [load]);
  // Keep what is on screen (including your own saves) for the next visit
  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (data && synced.current && uid) void writeDeskCache(`asanikah:${uid}`, { data, synced: synced.current });
  }, [data]);

  const save = async () => {
    const user = auth.currentUser; if (!user || !draft) return;
    setSaving(true); setSaveError("");
    try {
      const res = await fetch("/api/admin/asanikah", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify(draft),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `HTTP ${res.status}`);
      setDraft(null);
      await load();
    } catch (e) { setSaveError(e instanceof Error ? e.message : String(e)); }
    setSaving(false);
  };

  const saveSuggestion = async () => {
    const user = auth.currentUser; if (!user || !sDraft) return;
    setSaving(true); setSaveError("");
    try {
      const res = await fetch("/api/admin/asanikah", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ kind: "suggestion", ...sDraft }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `HTTP ${res.status}`);
      setSDraft(null);
      await load();
    } catch (e) { setSaveError(e instanceof Error ? e.message : String(e)); }
    setSaving(false);
  };

  const now = data ? new Date(data.now).getTime() : Date.now();
  const match = useCallback((r: Rishta) => {
    if (!q.trim()) return true;
    const s = q.trim().toLowerCase();
    return [r.askerCode, r.targetCode, r.askerName, r.ownerName, r.askerSummary, r.targetSummary].join(" ").toLowerCase().includes(s);
  }, [q]);
  const allRishtas = useMemo(() => (data?.rishtas ?? []).filter(match).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))), [data, match]);
  // Saqib sees exactly what the admins see (Taimoor, Dec 8 2026), only numbers/emails are hidden server-side
  const rishtas = allRishtas;
  const due = rishtas.filter(r => r.nextActionAt && new Date(r.nextActionAt).getTime() <= now).sort((a, b) => String(a.nextActionAt).localeCompare(String(b.nextActionAt)));
  const upcoming = rishtas.filter(r => r.nextActionAt && new Date(r.nextActionAt).getTime() > now).sort((a, b) => String(a.nextActionAt).localeCompare(String(b.nextActionAt)));

  const counts = useMemo(() => {
    const all = data?.rishtas ?? [];
    return {
      due: all.filter(r => r.nextActionAt && new Date(r.nextActionAt).getTime() <= now).length,
      waiting: all.filter(r => ["sent", "reminded"].includes(r.status)).length,
      yes: all.filter(r => ["owner_yes", "both_yes", "connected"].includes(r.status)).length,
      closed: all.filter(r => !OPEN.includes(r.status)).length,
      profiles: data?.profiles.length ?? 0,
    };
  }, [data, now]);

  const chats = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data?.chats ?? []).filter(c => !s || [c.name, c.leadName, c.code, c.lastText, c.waitingWhat, ...c.rishtasAsked.map(r => r.code), ...c.rishtasReceived.map(r => r.code)].join(" ").toLowerCase().includes(s));
  }, [data, q]);
  // a code typed in the search box → that profile, with its Instagram / Facebook post
  const found = useMemo(() => {
    const k = codeKey(q.trim());
    if (!looksLikeCode(q)) return [];
    const ps = data?.profiles ?? [];
    const exact = ps.filter(p => codeKey(p.code) === k);
    return exact.length ? exact : ps.filter(p => fold(codeKey(p.code)) === fold(k));
  }, [data, q]);
  // Profiles tab: every posted profile, newest first, searched by code, name, city or anything in their details
  const profileList = useMemo(() => {
    const s = q.trim().toLowerCase(), k = looksLikeCode(q) ? codeKey(q) : "";
    return (data?.profiles ?? [])
      .filter(p => !doneOnly || p.done)
      .filter(p => !s || (k ? fold(codeKey(p.code)) === fold(k) : [p.code, p.name, p.city, p.summary, p.details, p.ethnicity, p.education].join(" ").toLowerCase().includes(s)))
      .sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)));
  }, [data, q, doneOnly]);
  // Matches tab: each woman with the men suggested for her, most urgent first
  const byCode = useMemo(() => new Map((data?.profiles ?? []).map(p => [p.code, p])), [data]);
  const matchList = useMemo(() => {
    const s = q.trim().toLowerCase();
    const rank = (x: Suggestion) => x.men.some(m => m.status === "he_yes") ? 0 : x.men.some(m => m.status === "she_yes") ? 1 : x.men.some(m => m.status === "suggested") ? 2 : x.men.some(m => m.status === "offered") ? 3 : 4;
    return (data?.suggestions ?? [])
      // someone whose rishta is done is not work to do: their pairs stay only under "All"
      .map(x => mFilter === "all" ? x : { ...x, men: byCode.get(x.womanCode)?.done ? [] : x.men.filter(m => !byCode.get(m.code)?.done) })
      .filter(x => x.men.length)
      .filter(x => mFilter === "all" || (mFilter === "todo" ? x.men.some(m => ["suggested", "she_yes", "he_yes"].includes(m.status)) : x.men.some(m => m.status === mFilter)))
      .filter(x => !s || [x.womanCode, ...x.men.map(m => m.code)].some(c => {
        const p = byCode.get(c); return [c, p?.name, p?.city, p?.summary].join(" ").toLowerCase().includes(s);
      }))
      .sort((a, b) => rank(a) - rank(b) || a.womanCode.localeCompare(b.womanCode));
  }, [data, q, mFilter, byCode]);
  const matchCounts = useMemo(() => {
    const men = (data?.suggestions ?? []).flatMap(x => byCode.get(x.womanCode)?.done ? [] : x.men.filter(m => !byCode.get(m.code)?.done));
    return Object.fromEntries(SUGG_ORDER.map(k => [k, men.filter(m => m.status === k).length]));
  }, [data, byCode]);

  const chatGroups = useMemo(() => GROUPS.map(g => ({ ...g, list: chats.filter(g.test).sort((a, b) => (g.k === "us" || g.k === "human")
    ? String(a.lastClientAt).localeCompare(String(b.lastClientAt)) : String(b.lastAt).localeCompare(String(a.lastAt))) })), [chats]);
  const syncedAt = useMemo(() => (data?.chats ?? []).reduce<string | null>((m, c) => (c.syncedAt && (!m || c.syncedAt > m) ? c.syncedAt : m), null), [data]);

  // day view: profiles posted + rishta events, per WIB date
  const days = useMemo(() => {
    const map = new Map<string, { profiles: Profile[]; events: { r: Rishta; e: Event }[] }>();
    const get = (k: string) => { if (!map.has(k)) map.set(k, { profiles: [], events: [] }); return map.get(k)!; };
    const s = q.trim().toLowerCase();
    for (const p of data?.profiles ?? []) {
      if (s && ![p.code, p.name, p.summary].join(" ").toLowerCase().includes(s)) continue;
      const k = dayKey(p.publishedAt); if (k) get(k).profiles.push(p);
    }
    for (const r of allRishtas) for (const e of r.events) { const k = dayKey(e.at); if (k) get(k).events.push({ r, e }); }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0])).map(([k, v]) => ({
      key: k,
      profiles: v.profiles.sort((a, b) => String(a.publishedAt).localeCompare(String(b.publishedAt))),
      events: v.events.sort((a, b) => String(a.e.at).localeCompare(String(b.e.at))),
    }));
  }, [data, allRishtas, q]);

  const Pill = ({ status }: { status: string }) => {
    const s = STATUS[status] ?? { en: status, id: status, bg: "#F1F5F9", fg: "#475569" };
    return <span className="rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap" style={{ background: s.bg, color: s.fg }}>{lang === "id" ? s.id : s.en}</span>;
  };
  const Kufu = ({ r }: { r: Rishta }) => !r.kufu ? null : (
    <span title={r.kufuNote ?? ""} className="rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap"
      style={r.kufu === "ok" ? { background: "#DCFCE7", color: "#166534" } : r.kufu === "weak" ? { background: "#FEF3C7", color: "#92400E" } : { background: "#FEE2E2", color: "#991B1B" }}>
      kufu {r.kufu === "ok" ? "✓" : r.kufu === "weak" ? "~" : "✗"}
    </span>
  );
  const Code = ({ code, link }: { code: string; link: string }) => !code ? <span className="text-slate-400">—</span> : (
    <button onClick={e => { e.stopPropagation(); setQ(code); }} className="font-mono text-[12.5px] font-bold hover:underline" style={{ color: GREEN }} title={link}>{code}</button>
  );

  const DonePill = () => <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-900 whitespace-nowrap">{t("Rishta done", "Rishta selesai")}</span>;

  const RishtaCard = ({ r, showNext, readOnly }: { r: Rishta; showNext?: boolean; readOnly?: boolean }) => {
    const overdueH = r.nextActionAt ? Math.round((now - new Date(r.nextActionAt).getTime()) / 3600e3) : 0;
    const open = openId === r.id;
    return (
      <div className="rounded-xl border border-slate-200 bg-white">
        <div role="button" tabIndex={0} onClick={() => setOpenId(open ? null : r.id)} onKeyDown={e => { if (e.key === "Enter") setOpenId(open ? null : r.id); }} className="w-full cursor-pointer p-3 text-left">
          <div className="flex flex-wrap items-center gap-2">
            <Code code={r.askerCode} link={r.askerLink} />
            <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
            <Code code={r.targetCode} link={r.targetLink} />
            <Pill status={r.status} />
            <Kufu r={r} />
            {r.handler && r.handler !== "bot" && <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-bold text-violet-800 whitespace-nowrap">{r.handler}</span>}
            <span className="ml-auto text-[11px] text-slate-400">{t("updated", "diperbarui")} {ago(r.updatedAt, now)} {t("ago", "lalu")}</span>
          </div>
          <div className="mt-1.5 grid gap-1 text-[12px] text-slate-600 sm:grid-cols-2">
            <div><span className="font-semibold text-slate-800">{r.askerName || t("Asker", "Peminat")}</span> · {r.askerSummary}</div>
            <div><span className="font-semibold text-slate-800">{r.ownerName || t("Owner", "Pemilik")}</span> · {r.targetSummary}</div>
          </div>
          {showNext && r.nextAction && (
            <div className={`mt-2 flex items-start gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] ${overdueH > 0 ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-800"}`}>
              {overdueH > 0 ? <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
              <span><b>{overdueH > 0 ? `${t("Overdue", "Terlambat")} ${overdueH < 48 ? overdueH + "h" : Math.round(overdueH / 24) + "d"}: ` : `${t("Due", "Jatuh tempo")} ${fmt(r.nextActionAt)}: `}</b>{r.nextAction}</span>
            </div>
          )}
        </div>
        {open && (
          <div className="border-t border-slate-100 px-3 pb-3 pt-2">
            {r.kufuNote && <p className="mb-2 text-[12px] text-slate-600"><b>{t("Kufu note", "Catatan kufu")}:</b> {r.kufuNote}</p>}
            {r.reviewedAt && <p className="mb-2 text-[12px] text-slate-600"><b>{t("Team review", "Review tim")}:</b> {r.reviewDecision === "declined" ? t("not sent", "tidak dikirim") : t("sent", "dikirim")} · {r.reviewedBy} · {fmt(r.reviewedAt)}{r.reviewNote ? ` · ${r.reviewNote}` : ""}</p>}
            <ol className="relative ml-1.5 border-l border-slate-200">
              {r.events.map((e, i) => (
                <li key={i} className="mb-2 ml-3">
                  <span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full" style={{ background: STATUS[e.status]?.fg ?? "#94A3B8" }} />
                  <div className="text-[11px] text-slate-400">{fmt(e.at)} · {e.by} · <Pill status={e.status} /></div>
                  <div className="text-[12.5px] text-slate-700">{e.text}</div>
                </li>
              ))}
            </ol>
            <div className="mt-1 flex gap-3 text-[12px]">
              {r.askerLink && <a href={r.askerLink} target="_blank" rel="noreferrer" className="font-semibold hover:underline" style={{ color: GREEN }}>{r.askerCode} reel ↗</a>}
              {r.targetLink && <a href={r.targetLink} target="_blank" rel="noreferrer" className="font-semibold hover:underline" style={{ color: GREEN }}>{r.targetCode} reel ↗</a>}
            </div>
            {readOnly && rishtaOnly ? null : draft?.id !== r.id ? (
              <button onClick={() => { setSaveError(""); setDraft({ id: r.id, status: r.status === "requested" ? "team_review" : r.status, note: "", toldAsker: false, toldOwner: false }); }}
                className="mt-3 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold text-white" style={{ background: GREEN }}>
                {t("Update: record what you did", "Update: catat yang dikerjakan")}
              </button>
            ) : (
              <div className="mt-3 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <label className="block text-[12px] font-semibold text-slate-700">{t("Status now", "Status sekarang")}
                  <select value={draft.status} onChange={e => setDraft({ ...draft, status: e.target.value })}
                    className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[12.5px] font-normal">
                    {Array.from(new Set([draft.status, ...SET_STATUS])).map(k => <option key={k} value={k}>{lang === "id" ? (STATUS[k]?.id ?? k) : (STATUS[k]?.en ?? k)}</option>)}
                  </select>
                </label>
                <label className="block text-[12px] font-semibold text-slate-700">{t("What you did / what they said", "Apa yang dikerjakan / dijawab")}
                  <textarea value={draft.note} onChange={e => setDraft({ ...draft, note: e.target.value })} rows={3}
                    placeholder={t("e.g. Sent AN-YYYY's reel to the owner on Instagram, kufu fine", "mis. Kirim reel ke pemilik di Instagram")}
                    className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[12.5px] font-normal" />
                </label>
                <div className="flex flex-wrap gap-4 text-[12px] text-slate-700">
                  <label className="flex items-center gap-1.5"><input type="checkbox" checked={draft.toldAsker} onChange={e => setDraft({ ...draft, toldAsker: e.target.checked })} />{t("I told the asker", "Peminat sudah diberi tahu")}</label>
                  <label className="flex items-center gap-1.5"><input type="checkbox" checked={draft.toldOwner} onChange={e => setDraft({ ...draft, toldOwner: e.target.checked })} />{t("I told the owner", "Pemilik sudah diberi tahu")}</label>
                </div>
                {saveError && <p className="text-[12px] text-red-700">{saveError}</p>}
                <div className="flex gap-2">
                  <button disabled={saving || !draft.note.trim()} onClick={save} className="rounded-lg px-3 py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-50" style={{ background: GREEN }}>
                    {saving ? t("Saving…", "Menyimpan…") : t("Save", "Simpan")}
                  </button>
                  <button onClick={() => setDraft(null)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[12.5px] font-semibold text-slate-600">{t("Cancel", "Batal")}</button>
                </div>
                {!rishtaOnly && !(r.handler && r.handler !== "bot") && <p className="text-[11px] text-slate-500">{t("After you save, you handle this rishta and the bot stops messaging about it.", "Setelah disimpan, rishta ini ditangani manual dan bot berhenti.")}</p>}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const ProfileCard = ({ p, startOpen }: { p: Profile; startOpen?: boolean }) => {
    const open = startOpen || openId === "profile:" + p.code;
    const rs = (data?.rishtas ?? []).filter(r => r.askerCode === p.code || r.targetCode === p.code)
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    const basics = [p.gender && (p.gender === "female" ? t("Woman", "Perempuan") : t("Man", "Laki-laki")), p.age, p.city, p.religion, p.education, p.ethnicity].filter(Boolean).join(" · ");
    return (
      <div className="rounded-xl border bg-white" style={{ borderColor: startOpen ? GREEN : "#E2E8F0", borderWidth: startOpen ? 2 : 1 }}>
        <div role="button" tabIndex={0} onClick={() => !startOpen && setOpenId(open ? null : "profile:" + p.code)} onKeyDown={e => { if (e.key === "Enter" && !startOpen) setOpenId(open ? null : "profile:" + p.code); }}
          className={`flex flex-wrap items-center gap-x-3 gap-y-2 p-3 text-left ${startOpen ? "" : "cursor-pointer"}`}>
          <span className="font-mono text-[14px] font-bold" style={{ color: GREEN }}>{p.code}</span>
          {p.done && <DonePill />}
          {p.done && p.done.posterStatus !== "published" && p.done.igHidden && p.done.familyOk && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">{t("Poster ready to publish", "Poster siap diterbitkan")}</span>}
          {looksLikeCode(q) && codeKey(p.code) !== codeKey(q) && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">{t("closest match", "paling mirip")}</span>}
          <span className="min-w-0 flex-1 text-[12.5px] text-slate-700">
            <b>{basics || p.summary || "—"}</b>{p.name && <span className="text-slate-400"> · {t("chat", "chat")}: {p.name}</span>}
            <span className="text-slate-400"> · {t("posted", "diposting")} {fmt(p.publishedAt)}</span>
          </span>
          {p.igLink && <a href={p.igLink} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()} className="rounded-lg px-3 py-1.5 text-[12.5px] font-semibold text-white" style={{ background: "#C13584" }}>Instagram ↗</a>}
          {p.fbLink && <a href={p.fbLink} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()} className="rounded-lg px-3 py-1.5 text-[12.5px] font-semibold text-white" style={{ background: "#0866FF" }}>Facebook ↗</a>}
          <button onClick={e => { e.stopPropagation(); setDoneCode(p.code); }} className="rounded-lg border px-3 py-1.5 text-[12.5px] font-semibold" style={{ borderColor: GREEN, color: GREEN }}>{p.done ? t("Rishta done: details", "Rishta selesai: detail") : t("Rishta done", "Rishta selesai")}</button>
        </div>
        {open && (
          <div className="space-y-3 border-t border-slate-100 px-3 pb-3 pt-2 text-[12.5px]">
            <div>
              <h4 className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">{t("What they gave us", "Data dari mereka")}</h4>
              <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-2.5 text-slate-800">{p.details || "—"}</p>
            </div>
            {(p.phone || p.email || p.social) && (
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-600">
                {p.phone && <span><b>{t("Phone", "Telepon")}:</b> {p.phone}</span>}
                {p.email && <span><b>Email:</b> {p.email}</span>}
                {p.social && /^https?:/.test(p.social) && <a href={p.social} target="_blank" rel="noreferrer" className="font-semibold hover:underline" style={{ color: GREEN }}>{t("Their own social profile", "Profil sosial mereka")} ↗</a>}
              </div>
            )}
            {p.caption && (
              <details>
                <summary className="cursor-pointer text-[11px] font-bold uppercase tracking-wide text-slate-400">{t("Posted caption (public)", "Caption yang diposting (publik)")}</summary>
                <p className="mt-1 whitespace-pre-wrap rounded-lg bg-slate-50 p-2.5 text-slate-700">{p.caption}</p>
              </details>
            )}
            <div>
              <h4 className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">{t("Rishtas", "Rishta")} ({rs.length})</h4>
              {rs.length === 0 ? <p className="text-slate-400">—</p> : (
                <div className="space-y-1">
                  {rs.map(r => (
                    <div key={r.id} className="flex flex-wrap items-center gap-2">
                      <span className="text-slate-600">{r.askerCode === p.code ? <>{t("they asked for", "mereka minta")} <Code code={r.targetCode} link={r.targetLink} /></> : <><Code code={r.askerCode} link={r.askerLink} /> {t("asked for them", "minta mereka")}</>}</span>
                      <Pill status={r.status} />
                      <span className="text-[11px] text-slate-400">{fmt(r.updatedAt)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  /* One person in a match, with everything Saqib needs to find them in Business Suite: chat name, code, basics,
     what they want, and their Instagram / Facebook reel and own profile. */
  const Person = ({ code }: { code: string }) => {
    const p = byCode.get(code);
    if (!p) return <div className="text-[12px] text-slate-400">{code} — {t("profile not found", "profil tidak ditemukan")}</div>;
    const cap = p.caption || "";
    const facts = [capField(cap, /^▫️ Age/) || p.age, capField(cap, /^▫️ City/) || p.city, capField(cap, /^▫️ Education/), capField(cap, /^▫️ Profession/),
      capField(cap, /^▫️ Income/), capField(cap, /^▫️ Marital/), capField(cap, /^▫️ Sect/), capField(cap, /^▫️ Qaum/), capField(cap, /^▫️ Height/)].filter(Boolean).join(" · ");
    const wants = lookingFor(cap);
    return (
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-mono text-[13px] font-bold" style={{ color: GREEN }}>{p.code}</span>
          <span className="text-[13px] font-semibold text-slate-900">{p.name || "—"}</span>
          {p.done && <DonePill />}
        </div>
        <div className="mt-0.5 text-[12px] text-slate-600">{facts}</div>
        {wants && <div className="mt-0.5 text-[12px] text-slate-500"><b className="text-slate-600">{t("Wants", "Mencari")}:</b> {wants}</div>}
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {p.igLink && <a href={p.igLink} target="_blank" rel="noreferrer" className="rounded-md px-2 py-1 text-[11.5px] font-semibold text-white" style={{ background: "#C13584" }}>Instagram reel ↗</a>}
          {p.fbLink && <a href={p.fbLink} target="_blank" rel="noreferrer" className="rounded-md px-2 py-1 text-[11.5px] font-semibold text-white" style={{ background: "#0866FF" }}>Facebook reel ↗</a>}
          {p.social && /^https?:/.test(p.social) && <a href={p.social} target="_blank" rel="noreferrer" className="rounded-md border border-slate-200 px-2 py-1 text-[11.5px] font-semibold text-slate-700">{t("Their own profile", "Profil mereka")} ↗</a>}
          <button onClick={() => { setTab("profiles"); setQ(p.code); }} className="rounded-md border border-slate-200 px-2 py-1 text-[11.5px] font-semibold text-slate-700">{t("All details", "Semua detail")}</button>
        </div>
      </div>
    );
  };
  const SuggPill = ({ status }: { status: string }) => {
    const s = SUGG[status] ?? { label: status, bg: "#F1F5F9", fg: "#475569" };
    return <span className="rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap" style={{ background: s.bg, color: s.fg }}>{s.label}</span>;
  };
  const MatchCard = ({ x }: { x: Suggestion }) => (
    <div className="rounded-xl border border-slate-200 bg-white">
      <div className="flex gap-3 rounded-t-xl bg-pink-50/60 p-3">
        <span className="mt-0.5 text-[11px] font-bold uppercase tracking-wide text-pink-700">{t("Her", "Dia")}</span>
        <Person code={x.womanCode} />
      </div>
      <div className="divide-y divide-slate-100">
        {x.men.map(m => {
          const editing = sDraft?.woman === x.womanCode && sDraft.man === m.code;
          const next = SUGG[m.status]?.next;
          return (
            <div key={m.code} className="p-3">
              <div className="flex gap-3">
                <span className="mt-0.5 text-[11px] font-bold uppercase tracking-wide text-sky-700">{t("Him", "Dia")}</span>
                <Person code={m.code} />
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <SuggPill status={m.status} />
                  <span title={m.kufu === "check" ? t("Some details are missing: ask before offering", "Ada data kosong") : ""} className="rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap" style={m.kufu === "ok" ? { background: "#DCFCE7", color: "#166534" } : m.kufu === "check" ? { background: "#E0F2FE", color: "#075985" } : { background: "#FEF3C7", color: "#92400E" }}>kufu {m.kufu === "ok" ? "✓" : m.kufu === "check" ? "?" : "~"}</span>
                </div>
              </div>
              <div className="ml-10 mt-2 space-y-1 text-[12px]">
                {m.why && <div className="text-emerald-800">✓ {m.why}</div>}
                {m.flags && <div className="text-amber-800">⚠ {m.flags}</div>}
                {next && <div className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-amber-900"><b>{t("Next", "Berikutnya")}:</b> {next}</div>}
                {m.events.map((e, i) => <div key={i} className="text-slate-500">{fmt(e.at)} · {e.by} · <SuggPill status={e.status} /> {e.text}</div>)}
                {!editing ? (
                  <button onClick={() => { setSaveError(""); setSDraft({ woman: x.womanCode, man: m.code, status: (i => i >= 0 && i < 4 ? SUGG_ORDER[i + 1] : m.status)(SUGG_ORDER.indexOf(m.status)), note: "" }); }}
                    className="mt-1 rounded-lg px-3 py-1.5 text-[12px] font-semibold text-white" style={{ background: GREEN }}>{t("Update: record what you did", "Update: catat yang dikerjakan")}</button>
                ) : (
                  <div className="mt-1 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <select value={sDraft.status} onChange={e => setSDraft({ ...sDraft, status: e.target.value })} className="block w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[12.5px]">
                      {SUGG_ORDER.map(k => <option key={k} value={k}>{SUGG[k].label}</option>)}
                    </select>
                    <textarea value={sDraft.note} onChange={e => setSDraft({ ...sDraft, note: e.target.value })} rows={2}
                      placeholder={t("e.g. Sent his reel to her brother on Instagram", "mis. Kirim reel ke keluarganya")}
                      className="block w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[12.5px]" />
                    {saveError && <p className="text-[12px] text-red-700">{saveError}</p>}
                    <div className="flex gap-2">
                      <button disabled={saving} onClick={saveSuggestion} className="rounded-lg px-3 py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-50" style={{ background: GREEN }}>{saving ? t("Saving…", "Menyimpan…") : t("Save", "Simpan")}</button>
                      <button onClick={() => setSDraft(null)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[12.5px] font-semibold text-slate-600">{t("Cancel", "Batal")}</button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const ChatRow = ({ c }: { c: Chat }) => {
    const open = openId === "chat:" + c.id;
    const st = STAGE[c.stage] ?? STAGE.new;
    const waitH = c.waitingOn === "us" && c.lastClientAt ? Math.round((now - new Date(c.lastClientAt).getTime()) / 3600e3) : 0;
    return (
      <div className="rounded-xl border border-slate-200 bg-white">
        <div role="button" tabIndex={0} onClick={() => setOpenId(open ? null : "chat:" + c.id)} onKeyDown={e => { if (e.key === "Enter") setOpenId(open ? null : "chat:" + c.id); }} className="w-full cursor-pointer p-3 text-left">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded px-1.5 py-0.5 text-[10.5px] font-bold text-white" style={{ background: c.platform === "IG" ? "#C13584" : "#0866FF" }}>{c.platform}</span>
            <span className="text-[13px] font-semibold text-slate-900">{c.name}</span>
            {c.leadName && c.leadName !== c.name && <span className="text-[12px] text-slate-500">({c.leadName})</span>}
            {c.code && <Code code={c.code} link={c.reel} />}
            {humanNeeded(c) && <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white whitespace-nowrap"><Hand className="h-3 w-3" />{t("Human needed", "Perlu manusia")} · {c.handler}</span>}
            <span className="rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap" style={{ background: st.bg, color: st.fg }}>{lang === "id" ? st.id : st.en}</span>
            <span className="ml-auto text-[11px] text-slate-400">{fmt(c.lastAt)}</span>
          </div>
          <div className="mt-1 truncate text-[12.5px] text-slate-600">
            <span className="font-semibold text-slate-500">{c.lastFrom === "us" ? t("We", "Kita") : t("Them", "Mereka")}:</span> {c.lastText}
          </div>
          {c.waitingWhat && (
            <div className={`mt-2 flex items-start gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] ${c.waitingOn === "us" ? "bg-red-50 text-red-800" : c.stage === "details_in" ? "bg-amber-50 text-amber-800" : "bg-slate-50 text-slate-600"}`}>
              {c.waitingOn === "us" ? <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
              <span>{waitH > 0 && <b>{t("Waiting", "Menunggu")} {waitH < 48 ? waitH + "h" : Math.round(waitH / 24) + "d"}: </b>}{c.waitingWhat}</span>
            </div>
          )}
          <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-400">
            <span>{c.clientMsgs} {t("from them", "dari mereka")}{c.clientVoice ? ` (${c.clientVoice} voice)` : ""}{c.clientImages ? ` (${c.clientImages} img)` : ""} · {c.ourMsgs} {t("from us", "dari kita")}</span>
            {c.firstAt && <span>{t("first", "pertama")} {fmt(c.firstAt)}</span>}
            {c.rishtasAsked.length > 0 && <span>{t("asked for", "minta")} {c.rishtasAsked.map(r => r.code).join(", ")}</span>}
            {c.rishtasReceived.length > 0 && <span>{t("asked by", "diminta oleh")} {c.rishtasReceived.map(r => r.code).join(", ")}</span>}
          </div>
        </div>
        {open && (
          <div className="border-t border-slate-100 px-3 pb-3 pt-2">
            {c.nextStep && <p className="mb-2 text-[12px] text-slate-700"><b>{t("Next step", "Langkah berikut")}:</b> {c.nextStep}</p>}
            <div className="max-h-96 space-y-1.5 overflow-y-auto rounded-lg bg-slate-50 p-2">
              {c.transcript.map((m, i) => (
                <div key={i} className={`flex ${m.s === "U" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[80%] whitespace-pre-wrap rounded-lg px-2.5 py-1.5 text-[12px] ${m.s === "U" ? "bg-emerald-100 text-emerald-950" : "bg-white text-slate-800 shadow-sm"}`}>
                    <div className="mb-0.5 text-[10px] text-slate-400">{m.at ? fmt(m.at) : ""}</div>{m.t}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-2 flex gap-3 text-[12px]">
              {c.threadUrl && <a href={c.threadUrl} target="_blank" rel="noreferrer" className="font-semibold hover:underline" style={{ color: GREEN }}>{t("Open in Business Suite", "Buka di Business Suite")} ↗</a>}
              {c.leadId && <a href="/admin/calls" title={c.leadId} target="_blank" rel="noreferrer" className="font-semibold hover:underline" style={{ color: GREEN }}>Call Desk ↗</a>}
              {c.reel && <a href={c.reel} target="_blank" rel="noreferrer" className="font-semibold hover:underline" style={{ color: GREEN }}>{c.code} reel ↗</a>}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-5">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl text-white" style={{ background: GREEN }}><Heart className="h-5 w-5" /></div>
        <div>
          <h1 className="text-lg font-bold text-slate-900">Asanikah</h1>
          <p className="text-[12.5px] text-slate-500">{t("Every rishta, who it went to, and what happens next", "Setiap rishta, dikirim ke siapa, dan langkah berikutnya")}{rishtaOnly && data?.me ? ` · signed in as ${data.me}` : ""}</p>
        </div>
        <button onClick={load} className="ml-auto flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[12.5px] font-semibold text-slate-600">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> {t("Refresh", "Muat ulang")}
        </button>
      </div>

      <div className={`mb-4 grid grid-cols-2 gap-2 sm:grid-cols-5`}>
        {[
          { k: "due", label: t("Needs action now", "Perlu tindakan"), v: counts.due, icon: <AlertTriangle className="h-4 w-4" />, c: counts.due ? "#B91C1C" : "#64748B" },
          { k: "waiting", label: t("Waiting for answer", "Menunggu jawaban"), v: counts.waiting, icon: <Clock className="h-4 w-4" />, c: "#1E40AF" },
          { k: "yes", label: t("Interested", "Tertarik"), v: counts.yes, icon: <CheckCircle2 className="h-4 w-4" />, c: "#166534" },
          { k: "closed", label: t("Closed", "Selesai"), v: counts.closed, icon: <XCircle className="h-4 w-4" />, c: "#475569" },
          { k: "profiles", label: t("Profiles posted", "Profil diposting"), v: counts.profiles, icon: <Heart className="h-4 w-4" />, c: GREEN },
        ].map(s => (
          <div key={s.k} className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-500"><span style={{ color: s.c }}>{s.icon}</span>{s.label}</div>
            <div className="mt-1 text-2xl font-bold" style={{ color: s.c }}>{s.v}</div>
          </div>
        ))}
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg border border-slate-200 bg-white p-0.5">
          {([["inbox", t("Inbox", "Inbox")], ["action", t("Rishtas due", "Rishta jatuh tempo")], ["matches", t("Matches", "Jodoh")], ["rishtas", t("All rishtas", "Semua rishta")], ["profiles", t("Profiles", "Profil")], ["days", t("By day", "Per hari")]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className="rounded-md px-3 py-1.5 text-[12.5px] font-semibold"
              style={tab === k ? { background: GREEN, color: "#fff" } : { color: "#475569" }}>{l}</button>
          ))}
        </div>
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder={t("Code, name or city (e.g. AN-2YNJ)", "Kode, nama atau kota")}
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-8 text-[12.5px] outline-none focus:border-slate-400" />
          {q && <button onClick={() => setQ("")} className="absolute right-2 top-1.5 text-slate-400">×</button>}
        </div>
      </div>

      {error && <div className="mb-3 rounded-lg bg-red-50 p-3 text-[12.5px] text-red-700">{error}</div>}
      {data && tab !== "profiles" && looksLikeCode(q) && (
        <div className="mb-3 space-y-2">
          {found.length === 0 && <p className="rounded-xl bg-white p-3 text-[12.5px] text-slate-500">{t("No posted profile with this code.", "Tidak ada profil dengan kode ini.")}</p>}
          {found.map(p => <ProfileCard key={p.code} p={p} startOpen />)}
        </div>
      )}
      {!data && !error && <div className="p-8 text-center text-[13px] text-slate-400">{t("Loading…", "Memuat…")}</div>}

      {data && tab === "inbox" && (
        <div>
          <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {chatGroups.map(g => (
              <button key={g.k} onClick={() => setGroup(g.k)} className="rounded-xl border bg-white p-3 text-left"
                style={{ borderColor: group === g.k ? GREEN : "#E2E8F0", boxShadow: group === g.k ? `0 0 0 1px ${GREEN}` : undefined }}>
                <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-500">
                  {g.k === "human" ? <Hand className="h-4 w-4 text-red-700" /> : g.k === "us" ? <AlertTriangle className="h-4 w-4 text-red-700" /> : g.k === "details" ? <Inbox className="h-4 w-4 text-amber-700" /> : <MessageCircle className="h-4 w-4 text-slate-500" />}
                  {lang === "id" ? g.id : g.en}
                </div>
                <div className="mt-1 text-2xl font-bold" style={{ color: (g.k === "us" || g.k === "human") && g.list.length ? "#B91C1C" : g.k === "details" && g.list.length ? "#92400E" : "#334155" }}>{g.list.length}</div>
              </button>
            ))}
          </div>
          <p className="mb-2 text-[11.5px] text-slate-400">{chats.length} {t("conversations", "percakapan")} · {t("inbox synced", "inbox disinkron")} {fmt(syncedAt)}</p>
          <div className="space-y-2">
            {(chatGroups.find(g => g.k === group)?.list ?? []).map(c => <ChatRow key={c.id} c={c} />)}
            {(chatGroups.find(g => g.k === group)?.list.length ?? 0) === 0 && <p className="rounded-xl bg-white p-4 text-[12.5px] text-slate-500">{t("Nobody here.", "Tidak ada.")}</p>}
          </div>
        </div>
      )}

      {data && tab === "action" && (
        <div className="space-y-4">
          {(chatGroups.find(g => g.k === "human")?.list.length ?? 0) > 0 && (
            <button onClick={() => { setTab("inbox"); setGroup("human"); }} className="flex w-full items-center gap-2 rounded-xl bg-red-600 p-3 text-left text-[13px] font-semibold text-white">
              <Hand className="h-4 w-4 shrink-0" />
              {chatGroups.find(g => g.k === "human")?.list.length} {t("chats need a human reply (labelled \"Human needed\" in the Meta inbox)", "chat perlu dibalas manusia (label \"Human needed\" di inbox Meta)")}
              <ArrowRight className="ml-auto h-4 w-4" />
            </button>
          )}
          <section>
            <h2 className="mb-2 text-[13px] font-bold text-red-700">{t("Do now", "Kerjakan sekarang")} ({due.length})</h2>
            {due.length === 0 ? <p className="rounded-xl bg-white p-4 text-[12.5px] text-slate-500">{t("Nothing overdue. Every rishta has been handled.", "Tidak ada yang terlambat.")}</p>
              : <div className="space-y-2">{due.map(r => <Fragment key={r.id}>{RishtaCard({ r, showNext: true })}</Fragment>)}</div>}
          </section>
          <section>
            <h2 className="mb-2 text-[13px] font-bold text-slate-700">{t("Coming up", "Akan datang")} ({upcoming.length})</h2>
            <div className="space-y-2">{upcoming.map(r => <Fragment key={r.id}>{RishtaCard({ r, showNext: true })}</Fragment>)}</div>
          </section>
        </div>
      )}

      {data && tab === "matches" && (
        <div>
          <p className="mb-2 text-[12px] text-slate-500">{t("Women first: for each woman, men who fit her kufu (sect, marital history, age, education, city). Check each one, then offer him to her family. If she is interested, go to the man and tell him the fee. Nothing is sent automatically.", "Perempuan dulu: untuk tiap perempuan, laki-laki yang cocok kufunya. Tidak ada yang dikirim otomatis.")}</p>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {[["todo", t("To do", "Dikerjakan")], ...SUGG_ORDER.filter(k => matchCounts[k]).map(k => [k, `${SUGG[k].label} (${matchCounts[k]})`]), ["all", t("All", "Semua")]].map(([k, l]) => (
              <button key={k} onClick={() => setMFilter(k)} className="rounded-full border px-3 py-1 text-[12px] font-semibold"
                style={mFilter === k ? { background: GREEN, color: "#fff", borderColor: GREEN } : { background: "#fff", color: "#475569", borderColor: "#E2E8F0" }}>{l}</button>
            ))}
          </div>
          <p className="mb-2 text-[11.5px] text-slate-400">{matchList.length} {t("women", "perempuan")}</p>
          <div className="space-y-3">
            {matchList.map(x => <Fragment key={x.womanCode}>{MatchCard({ x })}</Fragment>)}
            {matchList.length === 0 && <p className="rounded-xl bg-white p-4 text-[12.5px] text-slate-500">{t("Nothing here.", "Tidak ada.")}</p>}
          </div>
        </div>
      )}

      {data && tab === "rishtas" && (
        <div className="space-y-2">
          {rishtas.length === 0 && <p className="rounded-xl bg-white p-4 text-[12.5px] text-slate-500">{t("No rishtas match.", "Tidak ada rishta.")}</p>}
          {rishtas.map(r => <Fragment key={r.id}>{RishtaCard({ r, showNext: Boolean(r.nextAction) })}</Fragment>)}
        </div>
      )}

      {data && tab === "profiles" && (
        <div>
          <div className="mb-2 flex gap-1.5">
            {([[false, t("All profiles", "Semua profil")], [true, `${t("Rishta done", "Rishta selesai")} (${data.profiles.filter(p => p.done).length})`]] as const).map(([k, l]) => (
              <button key={String(k)} onClick={() => setDoneOnly(k)} className="rounded-full border px-3 py-1 text-[12px] font-semibold"
                style={doneOnly === k ? { background: GREEN, color: "#fff", borderColor: GREEN } : { background: "#fff", color: "#475569", borderColor: "#E2E8F0" }}>{l}</button>
            ))}
          </div>
          <p className="mb-2 text-[11.5px] text-slate-400">{profileList.length} {t("profiles", "profil")}{q ? ` ${t("matching", "cocok dengan")} "${q}"` : ""} · {t("search by code, name, city or any detail; tap one to see everything they gave", "cari kode, nama, kota atau detail; klik untuk lihat semua data")}</p>
          <div className="space-y-2">
            {profileList.slice(0, 150).map(p => <ProfileCard key={p.code} p={p} startOpen={profileList.length === 1} />)}
            {profileList.length > 150 && <p className="text-[12px] text-slate-400">{t("Showing the newest 150. Search to find others.", "Menampilkan 150 terbaru. Cari untuk yang lain.")}</p>}
            {profileList.length === 0 && <p className="rounded-xl bg-white p-4 text-[12.5px] text-slate-500">{t("No profile found.", "Tidak ditemukan.")}</p>}
          </div>
        </div>
      )}

      {data && tab === "days" && (
        <div className="space-y-4">
          {days.map(d => (
            <section key={d.key} className="rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-2.5">
                <CalendarDays className="h-4 w-4" style={{ color: GREEN }} />
                <span className="text-[13.5px] font-bold text-slate-800">{dayLabel(d.key)}</span>
                <span className="ml-auto text-[11.5px] text-slate-500">{d.profiles.length} {t("profiles", "profil")} · {d.events.length} {t("rishta updates", "update rishta")}</span>
              </div>
              <div className="grid gap-4 p-4 md:grid-cols-2">
                <div>
                  <h3 className="mb-1.5 text-[11.5px] font-bold uppercase tracking-wide text-slate-400">{t("New profiles", "Profil baru")}</h3>
                  {d.profiles.length === 0 && <p className="text-[12px] text-slate-400">—</p>}
                  <ul className="space-y-1.5">
                    {d.profiles.map(p => (
                      <li key={p.code} className="text-[12.5px] text-slate-700">
                        <span className="mr-1 text-[11px] text-slate-400">{fmt(p.publishedAt).split(", ")[1] ?? ""}</span>
                        <Code code={p.code} link={p.link} /> <span className="font-semibold">{p.name}</span>
                        <div className="text-[11.5px] text-slate-500">{p.summary}
                          {!(p.igOk && p.fbOk && p.storyOk) && <span className="ml-1 text-amber-700">({[!p.igOk && "IG", !p.fbOk && "FB", !p.storyOk && "story"].filter(Boolean).join(", ")} {t("missing", "belum")})</span>}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="mb-1.5 text-[11.5px] font-bold uppercase tracking-wide text-slate-400">{t("Rishtas", "Rishta")}</h3>
                  {d.events.length === 0 && <p className="text-[12px] text-slate-400">—</p>}
                  <ul className="space-y-1.5">
                    {d.events.map(({ r, e }, i) => (
                      <li key={i} className="text-[12.5px] text-slate-700">
                        <span className="mr-1 text-[11px] text-slate-400">{fmt(e.at).split(", ")[1] ?? ""}</span>
                        <Code code={r.askerCode} link={r.askerLink} /> → <Code code={r.targetCode} link={r.targetLink} /> <Pill status={e.status} /> <span className="text-[11px] font-semibold text-slate-500">{e.by}</span>
                        <div className="text-[11.5px] text-slate-500">{e.text}</div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          ))}
        </div>
      )}

      {doneCode && byCode.get(doneCode) && (
        <AsanikahDoneDialog key={doneCode} p={byCode.get(doneCode)!} t={t} onClose={() => setDoneCode(null)} onChanged={load}
          openRishtas={(data?.rishtas ?? []).filter(r => OPEN.includes(r.status) && (r.askerCode === doneCode || r.targetCode === doneCode))
            .map(r => (r.askerCode === doneCode ? r.targetCode : r.askerCode || r.askerName)).filter(Boolean)} />
      )}
    </div>
  );
}
