"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, Copy, Loader2, MessageCircle, Plus } from "lucide-react";
import { DEFAULT_AGENT_RATE, GENDERS, MARITAL, REFERRAL_STATUSES, commissionOf, firstNameOf, type Agent, type AgentReferral } from "@/lib/agents";
import { callDeskFetch, useL, waLink } from "@/components/admin/calldesk/shared";
import { Tile } from "@/components/admin/calldesk/insights";
import { formatRupiah } from "@/components/admin/calldesk/outcome";

const API = "/api/admin/agents";
const SITE = "https://www.jodohmu.com";
const input = "h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800";
const primary = "h-10 rounded-lg bg-[#1B3A6B] px-5 text-sm font-bold text-white disabled:opacity-60";
const secondary = "h-10 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-600";
type Send = (body: Record<string, unknown>) => Promise<boolean>;
type Data = { isAdmin: boolean; agents: Agent[]; referrals: AgentReferral[] };

const welcome = (a: Agent) =>
  `Halo ${firstNameOf(a.name)}, terima kasih sudah membantu Jodohmu.\n\nKirim link ini ke orang yang serius ingin menikah. Mereka mengisi datanya sendiri dan tidak membayar apa pun:\n${SITE}/a/${a.id}\n\nIni halaman pribadi kamu untuk melihat prosesnya, jangan dibagikan:\n${SITE}/a/status/${a.statusToken}\n\nKomisi: ${a.rate}% dari yang dibayar klien, setelah perjodohan berhasil dan pembayaran terakhir kami terima.`;

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" onClick={async () => { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50">
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}{label}
    </button>
  );
}

function AgentForm({ agent, isAdmin, saving, onSave, onCancel }: { agent?: Agent; isAdmin: boolean; saving: boolean; onSave: Send; onCancel: () => void }) {
  const l = useL();
  const [f, setF] = useState({ name: agent?.name ?? "", phone: agent?.phone ?? "", city: agent?.city ?? "", notes: agent?.notes ?? "", rate: String(agent?.rate ?? DEFAULT_AGENT_RATE), active: agent?.active ?? true });
  return (
    <form className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2"
      onSubmit={(e) => { e.preventDefault(); void onSave({ action: agent ? "edit" : "create", id: agent?.id, ...f, rate: Number(f.rate) }).then((ok) => ok && onCancel()); }}>
      <input required className={input} placeholder={l({ id: "Nama agen *", en: "Agent's name *" })} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <input required type="tel" className={input} placeholder="WhatsApp *" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
      <input className={input} placeholder={l({ id: "Kota", en: "City" })} value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} />
      <label className="flex items-center gap-2 text-xs text-slate-500"><span className="shrink-0">{l({ id: "Komisi %", en: "Commission %" })}</span>
        <input type="number" min={0} max={50} step="any" disabled={!isAdmin} className={`${input} disabled:bg-slate-100`} value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} /></label>
      <textarea className={`${input} h-20 py-2 sm:col-span-2`} placeholder={l({ id: "Catatan", en: "Notes" })} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
      {agent && <p className="text-xs text-slate-500 sm:col-span-2">{l({ id: "Persentase baru hanya berlaku untuk orang yang diajak setelah ini.", en: "A new percentage only applies to people suggested from now on." })}</p>}
      {agent && <label className="flex items-center gap-2 text-sm text-slate-600 sm:col-span-2"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />{l({ id: "Link aktif", en: "Link is active" })}</label>}
      <div className="flex gap-2 sm:col-span-2"><button disabled={saving} className={primary}>{l({ id: "Simpan", en: "Save" })}</button>
        <button type="button" onClick={onCancel} className={secondary}>{l({ id: "Batal", en: "Cancel" })}</button></div>
    </form>
  );
}

function PersonForm({ agentId, saving, onSave, onCancel }: { agentId: string; saving: boolean; onSave: Send; onCancel: () => void }) {
  const l = useL();
  const [f, setF] = useState({ name: "", phone: "", gender: "", age: "", city: "", religion: "", maritalStatus: "", note: "" });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="grid gap-2 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2"
      onSubmit={(e) => { e.preventDefault(); void onSave({ action: "add_person", agentId, ...f }).then((ok) => ok && onCancel()); }}>
      <input required className={input} placeholder={l({ id: "Nama *", en: "Name *" })} value={f.name} onChange={set("name")} />
      <input type="tel" className={input} placeholder={l({ id: "WhatsApp (kosongkan jika lewat agen)", en: "WhatsApp (blank if only via the agent)" })} value={f.phone} onChange={set("phone")} />
      <select required className={input} aria-label={l({ id: "Jenis kelamin", en: "Gender" })} value={f.gender} onChange={set("gender")}><option value="">{l({ id: "Jenis kelamin *", en: "Gender *" })}</option>{GENDERS.map((g) => <option key={g.value} value={g.value}>{l(g.label)}</option>)}</select>
      <input type="number" min={19} max={99} className={input} placeholder={l({ id: "Usia", en: "Age" })} value={f.age} onChange={set("age")} />
      <input className={input} placeholder={l({ id: "Kota", en: "City" })} value={f.city} onChange={set("city")} />
      <input className={input} placeholder={l({ id: "Agama", en: "Religion" })} value={f.religion} onChange={set("religion")} />
      <select className={input} aria-label={l({ id: "Status pernikahan", en: "Marital status" })} value={f.maritalStatus} onChange={set("maritalStatus")}><option value="">{l({ id: "Status pernikahan", en: "Marital status" })}</option>{MARITAL.map((m) => <option key={m.value} value={m.value}>{l(m.label)}</option>)}</select>
      <input className={input} placeholder={l({ id: "Catatan", en: "Note" })} value={f.note} onChange={set("note")} />
      <p className="text-xs text-slate-500 sm:col-span-2">{l({ id: "Lebih baik mereka mengisi sendiri lewat link agen. Kalau ditambahkan di sini, minta persetujuan mereka dulu sebelum profilnya dibagikan.", en: "It's better if they sign up through the agent's link. If you add them here, get their consent before sharing their profile." })}</p>
      <div className="flex gap-2 sm:col-span-2"><button disabled={saving} className={primary}>{l({ id: "Tambah", en: "Add" })}</button>
        <button type="button" onClick={onCancel} className={secondary}>{l({ id: "Batal", en: "Cancel" })}</button></div>
    </form>
  );
}

function ProfileLinker({ person, saving, send }: { person: AgentReferral; saving: boolean; send: Send }) {
  const l = useL();
  const [people, setPeople] = useState<{ uid: string; name: string; age: string | null; city: string | null }[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!people) {
    return (
      <button type="button" disabled={busy} className="text-xs font-semibold text-[#1B3A6B] hover:underline disabled:opacity-60" onClick={async () => {
        setBusy(true); setFailed(false);
        try { setPeople((await callDeskFetch<{ people: NonNullable<typeof people> }>("/api/admin/suggestions?people=1")).people); }
        catch { setFailed(true); } finally { setBusy(false); }
      }}>{failed ? l({ id: "Gagal memuat, coba lagi", en: "Couldn't load, try again" }) : person.candidateUid ? l({ id: "Ganti profil", en: "Change profile" }) : l({ id: "Hubungkan ke profil", en: "Link to their profile" })}</button>
    );
  }
  return (
    <select className={input} disabled={saving} defaultValue="" aria-label={l({ id: "Pilih profil", en: "Pick a profile" })}
      onChange={(e) => { if (e.target.value) void send({ action: "link_profile", id: person.id, uid: e.target.value }).then((ok) => ok && setPeople(null)); }}>
      <option value="">{l({ id: "Pilih profil…", en: "Pick a profile…" })}</option>
      {people.map((p) => <option key={p.uid} value={p.uid}>{[p.name, p.age, p.city].filter(Boolean).join(" · ")}</option>)}
    </select>
  );
}

function PersonRow({ person, isAdmin, saving, send }: { person: AgentReferral; isAdmin: boolean; saving: boolean; send: Send }) {
  const l = useL();
  const [closing, setClosing] = useState(false);
  const [client, setClient] = useState("");
  const [paid, setPaid] = useState("");
  const amount = Number(paid.replace(/\D/g, ""));
  const tone = REFERRAL_STATUSES.find((s) => s.value === person.status)?.tone ?? "";
  return (
    <li className="space-y-2 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1 basis-52">
          <p className="text-sm font-bold text-slate-900">{person.name}</p>
          <p className="text-xs text-slate-500">{[l(GENDERS.find((g) => g.value === person.gender)?.label), person.age, person.city, person.religion].filter(Boolean).join(" · ")}</p>
        </div>
        {person.phone ? <a href={waLink(person.phone)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"><MessageCircle className="h-3.5 w-3.5" />{person.phone}</a>
          : <span className="text-xs font-semibold text-amber-700">{l({ id: "Hubungi lewat agen", en: "Contact via the agent" })}</span>}
        <select aria-label={l({ id: "Status", en: "Status" })} disabled={saving || Boolean(person.paidAt) || (person.status === "success" && !isAdmin)} value={closing ? "success" : person.status}
          className={`h-9 rounded-lg border px-2 text-xs font-bold ${tone}`}
          onChange={(e) => { if (e.target.value === "success") setClosing(true); else { setClosing(false); if (e.target.value !== person.status) void send({ action: "status", id: person.id, status: e.target.value }); } }}>
          {REFERRAL_STATUSES.filter((s) => s.value !== "success" || isAdmin || person.status === "success").map((s) => <option key={s.value} value={s.value}>{l(s.label)}</option>)}
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
        {!person.consentAt && <span className="font-semibold text-amber-700">{l({ id: "Belum memberi persetujuan sendiri", en: "Hasn't agreed themselves yet" })}</span>}
        {person.alreadyKnown && <span className="font-semibold text-amber-700">{l({ id: "Nomor ini sudah ada di Call Desk sebelumnya", en: "We already had this number in the Call Desk" })}</span>}
        {person.alsoBy.length > 0 && <span>{l({ id: `Diajak juga oleh ${person.alsoBy.join(", ")}`, en: `Also suggested by ${person.alsoBy.join(", ")}` })}</span>}
        {person.candidateUid && <a className="font-semibold text-slate-700 hover:underline" href={`/admin/candidates/${person.candidateUid}`}>{l({ id: "Profil", en: "Profile" })}: {person.candidateName}</a>}
        <ProfileLinker person={person} saving={saving} send={send} />
      </div>
      {person.note && <p className="text-xs text-slate-500">{person.note}</p>}
      {closing && (
        <form className="grid gap-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 sm:grid-cols-2"
          onSubmit={(e) => { e.preventDefault(); void send({ action: "success", id: person.id, clientName: client, clientPaid: amount }).then((ok) => ok && setClosing(false)); }}>
          <p className="text-xs text-slate-600 sm:col-span-2">{l({ id: "Isi setelah pembayaran terakhir klien masuk.", en: "Fill this in once the client's final payment has arrived." })}</p>
          <input required className={input} placeholder={l({ id: "Nama klien yang membayar", en: "Name of the client who paid" })} value={client} onChange={(e) => setClient(e.target.value)} />
          <input required inputMode="numeric" className={input} placeholder={l({ id: "Total yang diterima (Rp)", en: "Total received (Rp)" })} value={amount ? amount.toLocaleString("id-ID") : ""} onChange={(e) => setPaid(e.target.value)} />
          <p className="self-center text-sm font-bold text-slate-800">{l({ id: "Komisi", en: "Commission" })} {person.rate}%: {formatRupiah(commissionOf(amount || 0, person.rate))}</p>
          <div className="flex gap-2"><button disabled={saving || !amount} className={primary}>{l({ id: "Simpan", en: "Save" })}</button><button type="button" className={secondary} onClick={() => setClosing(false)}>{l({ id: "Batal", en: "Cancel" })}</button></div>
        </form>
      )}
      {person.commission !== null && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
          <span>{person.clientName} · {formatRupiah(person.clientPaid ?? 0)} × {person.rate}% = <strong className="text-slate-900">{formatRupiah(person.commission)}</strong></span>
          {person.paidAt ? <span className="font-bold text-emerald-700">{l({ id: "Sudah dibayar", en: "Paid" })} {person.paidAt.slice(0, 10)}</span>
            : isAdmin ? <button type="button" disabled={saving} className="rounded-lg bg-emerald-700 px-3 py-1.5 font-bold text-white disabled:opacity-60"
              onClick={() => { if (window.confirm(l({ id: "Uangnya sudah ditransfer ke agen? Ini tidak bisa dibatalkan.", en: "Have you already sent the money to the agent? This can't be undone." }))) void send({ action: "paid", id: person.id }); }}>
              {l({ id: "Tandai sudah dibayar", en: "Mark as paid" })}</button>
            : <span className="font-bold text-amber-700">{l({ id: "Belum dibayar", en: "Owed" })}</span>}
        </div>
      )}
    </li>
  );
}

function AgentCard({ agent, people, isAdmin, saving, send }: { agent: Agent; people: AgentReferral[]; isAdmin: boolean; saving: boolean; send: Send }) {
  const l = useL();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<"edit" | "person" | null>(null);
  const owed = people.reduce((sum, p) => sum + (p.commission && !p.paidAt ? p.commission : 0), 0);
  return (
    <article className="rounded-2xl border border-slate-200 bg-white">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 p-4 text-left">
        <span className="min-w-0 flex-1">
          <span className="block font-bold text-slate-900">{agent.name}{!agent.active && <span className="ml-2 text-xs font-semibold text-slate-400">{l({ id: "nonaktif", en: "inactive" })}</span>}</span>
          <span className="text-xs text-slate-500">{[agent.city, `${agent.rate}%`, l({ id: `${people.length} orang`, en: `${people.length} ${people.length === 1 ? "person" : "people"}` })].filter(Boolean).join(" · ")}</span>
        </span>
        {owed > 0 && <span className="text-sm font-bold text-amber-700">{l({ id: "Terutang", en: "Owed" })} {formatRupiah(owed)}</span>}
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="space-y-3 border-t border-slate-100 p-4">
          <div className="flex flex-wrap gap-2">
            <CopyButton text={`${SITE}/a/${agent.id}`} label={l({ id: "Link pendaftaran", en: "Signup link" })} />
            <CopyButton text={`${SITE}/a/status/${agent.statusToken}`} label={l({ id: "Halaman status agen", en: "Agent's status page" })} />
            <a href={waLink(agent.phone, welcome(agent))} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800"><MessageCircle className="h-3.5 w-3.5" />{l({ id: "Buka WhatsApp dengan kedua link", en: "Open WhatsApp with both links" })}</a>
          </div>
          {agent.notes && <p className="whitespace-pre-line text-sm text-slate-600">{agent.notes}</p>}
          <div className="flex gap-4">
            <button type="button" className="inline-flex items-center gap-1 text-xs font-bold text-[#1B3A6B] hover:underline" onClick={() => setForm(form === "person" ? null : "person")}><Plus className="h-3.5 w-3.5" />{l({ id: "Tambah orang", en: "Add a person" })}</button>
            <button type="button" className="text-xs font-bold text-slate-500 hover:underline" onClick={() => setForm(form === "edit" ? null : "edit")}>{l({ id: "Ubah agen", en: "Edit agent" })}</button>
          </div>
          {form === "edit" && <AgentForm agent={agent} isAdmin={isAdmin} saving={saving} onSave={send} onCancel={() => setForm(null)} />}
          {form === "person" && <PersonForm agentId={agent.id} saving={saving} onSave={send} onCancel={() => setForm(null)} />}
          {people.length ? <ul className="divide-y divide-slate-100">{people.map((p) => <PersonRow key={p.id} person={p} isAdmin={isAdmin} saving={saving} send={send} />)}</ul>
            : <p className="text-sm text-slate-500">{l({ id: "Belum mengajak siapa pun.", en: "Hasn't suggested anyone yet." })}</p>}
        </div>
      )}
    </article>
  );
}

// Referral agents: their links, the people they suggested, and what we owe them
export function AgentsDesk() {
  const l = useL();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);
  const load = useCallback(async () => {
    try { setData(await callDeskFetch<Data>(API)); setError(""); } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const send: Send = async (body) => {
    setSaving(true); setError("");
    try { await callDeskFetch(API, { method: "POST", body: JSON.stringify(body) }); await load(); return true; }
    catch (e) { setError((e as Error).message); return false; } finally { setSaving(false); }
  };
  const byAgent = useMemo(() => {
    const map = new Map<string, AgentReferral[]>();
    for (const r of data?.referrals ?? []) map.set(r.agentId, [...(map.get(r.agentId) ?? []), r]);
    return map;
  }, [data]);

  if (!data) return error ? <p role="alert" className="text-sm text-rose-600">{error} <button className="font-bold underline" onClick={() => void load()}>{l({ id: "Coba lagi", en: "Try again" })}</button></p> : <Loader2 className="h-6 w-6 animate-spin text-slate-400" />;
  const sum = (paid: boolean) => data.referrals.reduce((s, r) => s + (r.commission && Boolean(r.paidAt) === paid ? r.commission : 0), 0);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label={l({ id: "Agen", en: "Agents" })} value={String(data.agents.length)} />
        <Tile label={l({ id: "Orang yang diajak", en: "People suggested" })} value={String(data.referrals.length)} />
        <Tile label={l({ id: "Komisi terutang", en: "Commission owed" })} value={formatRupiah(sum(false))} />
        <Tile label={l({ id: "Komisi dibayar", en: "Commission paid" })} value={formatRupiah(sum(true))} />
      </div>
      {error && <p role="alert" className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
      {adding ? <AgentForm isAdmin={data.isAdmin} saving={saving} onSave={send} onCancel={() => setAdding(false)} />
        : <button type="button" className={primary} onClick={() => setAdding(true)}>{l({ id: "Tambah agen", en: "Add agent" })}</button>}
      {data.agents.length === 0 && <p className="text-sm text-slate-500">{l({ id: "Belum ada agen. Tambahkan orang yang sudah sering mengajak calon.", en: "No agents yet. Add the people who already suggest profiles to you." })}</p>}
      {data.agents.map((a) => <AgentCard key={a.id} agent={a} people={byAgent.get(a.id) ?? []} isAdmin={data.isAdmin} saving={saving} send={send} />)}
    </div>
  );
}
