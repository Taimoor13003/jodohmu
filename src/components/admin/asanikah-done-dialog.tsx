"use client";

import { useCallback, useEffect, useState } from "react";
import { auth } from "@/lib/firebase";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";

/* "Rishta done" for one Asanikah profile: mark the person as taken, archive the old reel by hand (Meta gives apps no
   way to), then publish the "Rishta ho gaya" poster. Saqib can do everything except publish. */

type Checks = { igHidden: boolean; fbHidden: boolean; familyOk: boolean };
export type DoneProfile = { code: string; name: string; igLink: string; fbLink: string; done?: ({ at: string | null; by: string } & Checks) | null };
type Poster = { status: string; error: string | null; permalink: string | null; fbStatus: string | null; fbPermalink: string | null; fbError: string | null; storyStatus: string | null; storyError: string | null };
type Preview = { image: string; caption: string; poster: Poster | null; canPost: boolean };

const GREEN = "#0F3D33";
const settled = (p: Poster) => p.status === "failed" || (p.status === "published" && !["waiting", "publishing"].includes(p.storyStatus ?? ""));

export default function AsanikahDoneDialog({ p, openRishtas, t, onClose, onChanged }: {
  p: DoneProfile; openRishtas: string[]; t: (en: string, id: string) => string; onClose: () => void; onChanged: () => void;
}) {
  const [checks, setChecks] = useState<Checks>({ igHidden: p.done?.igHidden ?? false, fbHidden: p.done?.fbHidden ?? false, familyOk: p.done?.familyOk ?? false });
  const [preview, setPreview] = useState<Preview | null>(null);
  const [caption, setCaption] = useState("");
  const [poster, setPoster] = useState<Poster | null>(null);
  const [busy, setBusy] = useState<"" | "mark" | "undo" | "post">("");
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const call = useCallback(async (body: Record<string, unknown>) => {
    const user = auth.currentUser;
    if (!user) throw new Error("Please sign in again.");
    const res = await fetch("/api/admin/asanikah/done", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
      body: JSON.stringify({ code: p.code, ...body }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
    return json;
  }, [p.code]);

  useEffect(() => {
    let on = true;
    call({ action: "preview" }).then((r: Preview) => { if (on) { setPreview(r); setCaption(r.caption); setPoster(r.poster); } })
      .catch(e => { if (on) setError(e instanceof Error ? e.message : String(e)); });
    return () => { on = false; };
  }, [call]);

  const run = async (kind: "mark" | "undo", then?: () => void) => {
    setBusy(kind); setError(""); setSaved(false);
    try { await call(kind === "mark" ? { action: "mark", ...checks } : { action: "undo" }); onChanged(); if (kind === "mark") setSaved(true); then?.(); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    setBusy("");
  };

  const publish = async (resume = false) => {
    setBusy("post"); setError(""); setConfirming(false); setSaved(false);
    try {
      if (!resume) await call({ action: "mark", ...checks });
      let now: Poster = (await call(resume ? { action: "finish" } : { action: "post", caption })).poster;
      setPoster(now);
      // Instagram takes a minute or two to process a video, then its story
      for (let i = 0; i < 25 && !settled(now); i++) {
        await new Promise(r => setTimeout(r, 8000));
        now = (await call({ action: "finish" })).poster;
        setPoster(now);
      }
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    onChanged();
    setBusy("");
  };

  const tick = (k: keyof Checks, label: React.ReactNode) => (
    <label className="flex items-start gap-2 text-[12.5px] text-slate-800">
      <input type="checkbox" className="mt-0.5" checked={checks[k]} disabled={Boolean(busy)} onChange={e => { setChecks({ ...checks, [k]: e.target.checked }); setSaved(false); }} />
      <span>{label}</span>
    </label>
  );
  const link = (href: string, label: string) => href
    ? <a href={href} target="_blank" rel="noreferrer" className="font-semibold underline" style={{ color: GREEN }}>{label} ↗</a> : label;
  const online = poster?.status === "published", going = poster?.status === "publishing";
  const missing = [!checks.igHidden && t("the old Instagram reel is archived or deleted", "reel Instagram lama diarsipkan atau dihapus"), !checks.familyOk && t("the family agrees", "keluarga setuju")].filter(Boolean);
  const button = "rounded-lg px-3 py-2 text-[12.5px] font-semibold disabled:opacity-50";

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-3 sm:p-6" onClick={() => !busy && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={`Rishta done ${p.code}`} onClick={e => e.stopPropagation()} className="w-full max-w-3xl rounded-2xl bg-white p-4 sm:p-5">
        <div className="mb-3 flex items-center gap-2">
          <h2 className="text-[15px] font-bold text-slate-900">{t("Rishta done", "Rishta selesai")} · <span className="font-mono" style={{ color: GREEN }}>{p.code}</span>{p.name && <span className="font-normal text-slate-500"> · {p.name}</span>}</h2>
          <button disabled={Boolean(busy)} onClick={onClose} aria-label={t("Close", "Tutup")} className="ml-auto rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-40"><X className="h-4 w-4" /></button>
        </div>
        <div className="grid gap-5 sm:grid-cols-[240px_1fr]">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {preview ? <img src={preview.image} alt={t("Rishta done poster", "Poster rishta selesai")} className="mx-auto w-full max-w-[240px] rounded-xl border border-slate-200" />
              : <div className="mx-auto flex aspect-[9/16] w-full max-w-[240px] items-center justify-center rounded-xl bg-slate-100 text-[12px] text-slate-400">{error ? t("No poster", "Tidak ada poster") : t("Making the poster…", "Membuat poster…")}</div>}
          </div>
          <div className="space-y-4">
            {openRishtas.length > 0 && (
              <div className="flex gap-2 rounded-lg bg-amber-50 p-2.5 text-[12.5px] text-amber-900"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{t("Still open for this person, so tell these families too:", "Masih terbuka untuk orang ini, beri tahu keluarga ini juga:")} <b>{openRishtas.join(", ")}</b></span></div>
            )}
            <section>
              <h3 className="text-[13px] font-bold text-slate-900">1. {t("Mark as done", "Tandai selesai")}</h3>
              <p className="mb-2 text-[12px] text-slate-500">{t("We stop suggesting this person to anyone. Nothing is posted.", "Orang ini tidak ditawarkan lagi. Tidak ada yang diposting.")}</p>
              {p.done
                ? <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-emerald-800"><CheckCircle2 className="h-4 w-4" /> {t("Marked by", "Ditandai oleh")} {p.done.by}
                    <button disabled={Boolean(busy)} onClick={() => run("undo", () => setChecks({ igHidden: false, fbHidden: false, familyOk: false }))} className="text-slate-500 underline">{busy === "undo" ? t("Undoing…", "Membatalkan…") : t("Undo: available again", "Batalkan: tersedia lagi")}</button></p>
                : <button disabled={Boolean(busy)} onClick={() => run("mark")} className={`${button} text-white`} style={{ background: GREEN }}>{busy === "mark" ? t("Saving…", "Menyimpan…") : t("Mark as done", "Tandai selesai")}</button>}
            </section>
            <section className="space-y-2">
              <h3 className="text-[13px] font-bold text-slate-900">2. {t("Before the poster", "Sebelum poster")}</h3>
              {tick("familyOk", t("The family agrees to a \"Rishta ho gaya\" poster (no name, age or city on it)", "Keluarga setuju dengan poster \"Rishta ho gaya\" (tanpa nama, umur, kota)"))}
              {tick("igHidden", <>{t("I archived (or deleted) the", "Saya sudah mengarsipkan (atau menghapus)")} {link(p.igLink, t("old Instagram reel", "reel Instagram lama"))} {t("in the Instagram app (three dots → Archive, which can be undone)", "di aplikasi Instagram (titik tiga → Arsipkan, bisa dibatalkan)")}</>)}
              {p.fbLink && tick("fbHidden", <>{t("The", "")} {link(p.fbLink, t("old Facebook reel", "Reel Facebook lama"))} {t("is hidden or removed too (if not, the poster goes to Instagram only)", "juga disembunyikan atau dihapus (jika belum, poster hanya ke Instagram)")}</>)}
              {p.done && !online && <p><button disabled={Boolean(busy)} onClick={() => run("mark")} className={`${button} border border-slate-200 text-slate-700`}>{busy === "mark" ? t("Saving…", "Menyimpan…") : t("Save these ticks", "Simpan centang")}</button>{saved && <span className="ml-2 text-[12px] text-emerald-700">{t("Saved", "Tersimpan")}</span>}</p>}
            </section>
            <section className="space-y-2">
              <h3 className="text-[13px] font-bold text-slate-900">3. {t("Publish the poster", "Terbitkan poster")}</h3>
              {poster && (online || going) ? (
                <div className="space-y-1 text-[12.5px] text-slate-700">
                  <p>Instagram: {online ? link(poster.permalink ?? "", t("online", "tayang")) : t("being processed, this takes a minute or two", "diproses, satu atau dua menit")}</p>
                  <p>Facebook: {poster.fbStatus === "published" ? link(poster.fbPermalink ?? "", t("online", "tayang")) : poster.fbStatus === "failed" ? <span className="text-red-700">{t("failed", "gagal")}: {poster.fbError}</span> : t("not posted", "tidak diposting")}</p>
                  <p>Story: {poster.storyStatus === "published" ? t("online", "tayang") : poster.storyStatus === "failed" ? <span className="text-red-700">{t("failed", "gagal")}: {poster.storyError}</span> : t("waiting", "menunggu")}</p>
                  {!busy && !settled(poster) && preview?.canPost && <button onClick={() => publish(true)} className={`${button} border border-slate-200`}>{t("Check again", "Cek lagi")}</button>}
                </div>
              ) : !preview ? null : !preview.canPost ? (
                <p className="text-[12.5px] text-slate-600">{t("Save the ticks above. Taimoor checks the poster and publishes it.", "Simpan centang di atas. Taimoor memeriksa dan menerbitkan.")}</p>
              ) : (
                <>
                  {poster?.status === "failed" && <p className="text-[12.5px] text-red-700">{t("Last try failed", "Percobaan terakhir gagal")}: {poster.error}</p>}
                  <textarea value={caption} disabled={Boolean(busy)} onChange={e => setCaption(e.target.value)} rows={7} aria-label={t("Caption", "Caption")} className="block w-full rounded-lg border border-slate-200 px-2.5 py-2 text-[12.5px]" />
                  {missing.length > 0 && <p className="text-[12px] text-amber-800">{t("Tick first:", "Centang dulu:")} {missing.join(", ")}.</p>}
                  {!confirming
                    ? <button disabled={Boolean(busy) || missing.length > 0 || !caption.trim()} onClick={() => setConfirming(true)} className={`${button} text-white`} style={{ background: GREEN }}>{busy === "post" ? t("Publishing…", "Menerbitkan…") : t("Publish poster", "Terbitkan poster")}</button>
                    : <div className="flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 p-2.5 text-[12.5px] text-amber-900">
                        <span>{checks.fbHidden || !p.fbLink ? t("Goes live now on Instagram, Facebook and the story.", "Tayang sekarang di Instagram, Facebook, dan story.") : t("Goes live now on Instagram and the story, not on Facebook.", "Tayang sekarang di Instagram dan story, tidak di Facebook.")}</span>
                        <button onClick={() => publish()} className={`${button} text-white`} style={{ background: GREEN }}>{t("Yes, publish", "Ya, terbitkan")}</button>
                        <button onClick={() => setConfirming(false)} className={`${button} border border-slate-200 bg-white text-slate-600`}>{t("Cancel", "Batal")}</button>
                      </div>}
                </>
              )}
            </section>
            {error && <p role="alert" className="rounded-lg bg-red-50 p-2.5 text-[12.5px] text-red-700">{error}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
