"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { auth } from "@/lib/firebase";
import { useLanguage } from "@/context/LanguageContext";
import { AlertTriangle, ArrowRight, CalendarDays, CheckCircle2, Clock, Heart, Inbox, MessageCircle, RefreshCw, Search, XCircle } from "lucide-react";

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
type Profile = { code: string; leadId: string; name: string; summary: string; link: string; publishedAt: string | null; igOk: boolean; fbOk: boolean; storyOk: boolean };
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
const GROUPS: { k: string; en: string; id: string; test: (c: Chat) => boolean }[] = [
  { k: "us", en: "Waiting for OUR reply", id: "Menunggu balasan kita", test: c => c.waitingOn === "us" },
  { k: "details", en: "Details in, profile not posted", id: "Data masuk, belum diposting", test: c => c.waitingOn !== "us" && c.stage === "details_in" },
  { k: "client", en: "Waiting for the client", id: "Menunggu klien", test: c => c.waitingOn === "client" && c.stage !== "details_in" },
  { k: "rest", en: "Nothing pending", id: "Tidak ada yang tertunda", test: c => c.waitingOn === "none" && c.stage !== "details_in" },
];

const GREEN = "#0F3D33";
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
  const [data, setData] = useState<{ scope: "all" | "rishta"; me: string; rishtas: Rishta[]; profiles: Profile[]; chats: Chat[]; now: string } | null>(null);
  const rishtaOnly = data?.scope === "rishta";
  const lang = rishtaOnly ? "en" : uiLang; // Saqib reads English
  const t = (en: string, id: string) => (lang === "id" ? id : en);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"inbox" | "action" | "rishtas" | "days" | "history">("inbox");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [group, setGroup] = useState("us");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    const user = auth.currentUser; if (!user) return;
    setLoading(true); setError("");
    try {
      const res = await fetch("/api/admin/asanikah", { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `HTTP ${res.status}`);
      const next = await res.json();
      setData(prev => { if (!prev && next.scope === "rishta") setTab("action"); return next; });
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    setLoading(false);
  }, []);
  useEffect(() => { load(); const i = setInterval(load, 120000); return () => clearInterval(i); }, [load]);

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

  const now = data ? new Date(data.now).getTime() : Date.now();
  const match = useCallback((r: Rishta) => {
    if (!q.trim()) return true;
    const s = q.trim().toLowerCase();
    return [r.askerCode, r.targetCode, r.askerName, r.ownerName, r.askerSummary, r.targetSummary].join(" ").toLowerCase().includes(s);
  }, [q]);
  const allRishtas = useMemo(() => (data?.rishtas ?? []).filter(match).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))), [data, match]);
  // Saqib's To do / open lists: only rishtas that still need a follow-up; History uses them all
  const rishtas = useMemo(() => (data?.scope === "rishta" ? allRishtas.filter(r => r.followUp) : allRishtas), [data, allRishtas]);
  const due = rishtas.filter(r => r.nextActionAt && new Date(r.nextActionAt).getTime() <= now).sort((a, b) => String(a.nextActionAt).localeCompare(String(b.nextActionAt)));
  const upcoming = rishtas.filter(r => r.nextActionAt && new Date(r.nextActionAt).getTime() > now).sort((a, b) => String(a.nextActionAt).localeCompare(String(b.nextActionAt)));

  const counts = useMemo(() => {
    const all = (data?.rishtas ?? []).filter(r => data?.scope !== "rishta" || r.followUp);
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
  const chatGroups = useMemo(() => GROUPS.map(g => ({ ...g, list: chats.filter(g.test).sort((a, b) => g.k === "us"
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
          <p className="text-[12.5px] text-slate-500">{rishtaOnly ? `Rishtas that need a follow-up${data?.me ? ` · signed in as ${data.me}` : ""}` : t("Every rishta, who it went to, and what happens next", "Setiap rishta, dikirim ke siapa, dan langkah berikutnya")}</p>
        </div>
        <button onClick={load} className="ml-auto flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[12.5px] font-semibold text-slate-600">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> {t("Refresh", "Muat ulang")}
        </button>
      </div>

      <div className={`mb-4 grid grid-cols-2 gap-2 ${rishtaOnly ? "sm:grid-cols-3" : "sm:grid-cols-5"}`}>
        {[
          { k: "due", label: t("Needs action now", "Perlu tindakan"), v: counts.due, icon: <AlertTriangle className="h-4 w-4" />, c: counts.due ? "#B91C1C" : "#64748B" },
          { k: "waiting", label: t("Waiting for answer", "Menunggu jawaban"), v: counts.waiting, icon: <Clock className="h-4 w-4" />, c: "#1E40AF" },
          { k: "yes", label: t("Interested", "Tertarik"), v: counts.yes, icon: <CheckCircle2 className="h-4 w-4" />, c: "#166534" },
          { k: "closed", label: t("Closed", "Selesai"), v: counts.closed, icon: <XCircle className="h-4 w-4" />, c: "#475569" },
          { k: "profiles", label: t("Profiles posted", "Profil diposting"), v: counts.profiles, icon: <Heart className="h-4 w-4" />, c: GREEN },
        ].filter(s => !rishtaOnly || (s.k !== "closed" && s.k !== "profiles")).map(s => (
          <div key={s.k} className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-500"><span style={{ color: s.c }}>{s.icon}</span>{s.label}</div>
            <div className="mt-1 text-2xl font-bold" style={{ color: s.c }}>{s.v}</div>
          </div>
        ))}
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg border border-slate-200 bg-white p-0.5">
          {(rishtaOnly
            ? [["action", "To do"], ["rishtas", "All open rishtas"], ["history", "History"], ["inbox", "Their chats"]] as const
            : [["inbox", t("Inbox", "Inbox")], ["action", t("Rishtas due", "Rishta jatuh tempo")], ["rishtas", t("All rishtas", "Semua rishta")], ["days", t("By day", "Per hari")]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className="rounded-md px-3 py-1.5 text-[12.5px] font-semibold"
              style={tab === k ? { background: GREEN, color: "#fff" } : { color: "#475569" }}>{l}</button>
          ))}
        </div>
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder={t("Code or name (e.g. AN-2YNJ)", "Kode atau nama")}
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-8 text-[12.5px] outline-none focus:border-slate-400" />
          {q && <button onClick={() => setQ("")} className="absolute right-2 top-1.5 text-slate-400">×</button>}
        </div>
      </div>

      {error && <div className="mb-3 rounded-lg bg-red-50 p-3 text-[12.5px] text-red-700">{error}</div>}
      {!data && !error && <div className="p-8 text-center text-[13px] text-slate-400">{t("Loading…", "Memuat…")}</div>}

      {data && tab === "inbox" && (
        <div>
          <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {chatGroups.map(g => (
              <button key={g.k} onClick={() => setGroup(g.k)} className="rounded-xl border bg-white p-3 text-left"
                style={{ borderColor: group === g.k ? GREEN : "#E2E8F0", boxShadow: group === g.k ? `0 0 0 1px ${GREEN}` : undefined }}>
                <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-500">
                  {g.k === "us" ? <AlertTriangle className="h-4 w-4 text-red-700" /> : g.k === "details" ? <Inbox className="h-4 w-4 text-amber-700" /> : <MessageCircle className="h-4 w-4 text-slate-500" />}
                  {lang === "id" ? g.id : g.en}
                </div>
                <div className="mt-1 text-2xl font-bold" style={{ color: g.k === "us" && g.list.length ? "#B91C1C" : g.k === "details" && g.list.length ? "#92400E" : "#334155" }}>{g.list.length}</div>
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

      {data && tab === "rishtas" && (
        <div className="space-y-2">
          {rishtas.length === 0 && <p className="rounded-xl bg-white p-4 text-[12.5px] text-slate-500">{t("No rishtas match.", "Tidak ada rishta.")}</p>}
          {rishtas.map(r => <Fragment key={r.id}>{RishtaCard({ r, showNext: Boolean(r.nextAction) })}</Fragment>)}
        </div>
      )}

      {data && tab === "history" && (
        <div className="space-y-2">
          <p className="text-[12px] text-slate-500">Every rishta ever asked: who asked for whom, each step, who did it, and how it ended. Open a card for its full timeline.</p>
          {allRishtas.length === 0 && <p className="rounded-xl bg-white p-4 text-[12.5px] text-slate-500">No rishtas match.</p>}
          {allRishtas.map(r => <Fragment key={r.id}>{RishtaCard({ r, showNext: r.followUp && Boolean(r.nextAction), readOnly: !r.followUp })}</Fragment>)}
        </div>
      )}

      {data && tab === "days" && !rishtaOnly && (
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
    </div>
  );
}
