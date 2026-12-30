"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { GENDERS, MARITAL, MIN_AGE } from "@/lib/agents";
import { AgentShell, cardClass, heroStyle } from "./agent-shell";

const field = "h-12 w-full rounded-xl border border-[#D6DCEA] bg-white px-3.5 text-[15px] text-[#102B61] outline-none focus:border-[#0B3A86]";
const labelText = "mb-1.5 block text-[13px] font-semibold text-[#102B61]";
const BLANK = { name: "", phone: "", gender: "", age: "", city: "", religion: "", maritalStatus: "", note: "", website: "" };

// Where someone an agent suggested gives us their own details, and agrees to it themselves
export function AgentSignup({ code, agentName }: { code: string; agentName: string }) {
  const { lang } = useLanguage();
  const l = (id: string, en: string) => (lang === "id" ? id : en);
  const [form, setForm] = useState(BLANK);
  const [agreed, setAgreed] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const set = (key: keyof typeof BLANK) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = form.phone.replace(/\D/g, "").length;
    if (digits < 9 || digits > 15) return setError(l("Nomor WhatsApp sepertinya belum benar.", "That WhatsApp number doesn't look right."));
    setState("sending");
    setError("");
    try {
      const res = await fetch(`/api/agent/${code}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, agreed }),
      });
      if (!res.ok) throw new Error();
      setState("done");
      window.scrollTo({ top: 0 });
    } catch {
      setError(l("Belum terkirim. Periksa isian dan koneksi, lalu coba lagi.", "It wasn't sent. Check your details and connection, then try again."));
      setState("idle");
    }
  };

  if (state === "done") {
    return (
      <AgentShell>
        <section className={`${cardClass} px-6 py-10 text-center`} role="status">
          <CheckCircle2 className="mx-auto h-12 w-12 text-[#2F6B52]" />
          <h1 className="mt-4 text-[22px] font-extrabold text-[#102B61]">{l("Data kamu sudah kami terima", "We've received your details")}</h1>
          <p className="mt-2 text-[14.5px] leading-relaxed text-[#52617C]">
            {l("Tim Jodohmu akan menghubungi kamu lewat WhatsApp. Kamu tidak perlu membayar apa pun untuk mendaftar di sini.",
              "The Jodohmu team will contact you on WhatsApp. You don't pay anything to sign up here.")}
          </p>
        </section>
      </AgentShell>
    );
  }

  return (
    <AgentShell>
      <section className={cardClass}>
        <div className="px-6 pb-7 pt-8 text-white" style={heroStyle}>
          <h1 className="text-[26px] font-extrabold leading-tight">{l(`${agentName} mengenalkan kamu ke Jodohmu`, `${agentName} is introducing you to Jodohmu`)}</h1>
          <p className="mt-2 text-[14px] leading-relaxed text-white/85">
            {l("Kami membantu orang yang serius ingin menikah, dari semua agama. Isi data singkat ini, lalu tim kami akan menghubungi kamu.",
              "We help people who are serious about marriage, from every faith. Fill in these short details and our team will contact you.")}
          </p>
        </div>
        <form onSubmit={submit} className="space-y-4 px-5 py-6 sm:px-6">
          <label className="block"><span className={labelText}>{l("Nama lengkap", "Full name")}</span>
            <input required maxLength={120} autoComplete="name" className={field} value={form.name} onChange={set("name")} /></label>
          <label className="block"><span className={labelText}>{l("Nomor WhatsApp", "WhatsApp number")}</span>
            <input required type="tel" inputMode="tel" autoComplete="tel" placeholder="08…" maxLength={30} className={field} value={form.phone} onChange={set("phone")} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className={labelText}>{l("Jenis kelamin", "Gender")}</span>
              <select required className={field} value={form.gender} onChange={set("gender")}>
                <option value="">{l("Pilih", "Choose")}</option>
                {GENDERS.map((g) => <option key={g.value} value={g.value}>{g.label[lang]}</option>)}
              </select></label>
            <label className="block"><span className={labelText}>{l("Usia", "Age")}</span>
              <input required type="number" inputMode="numeric" min={MIN_AGE} max={99} className={field} value={form.age} onChange={set("age")} /></label>
          </div>
          <label className="block"><span className={labelText}>{l("Kota tempat tinggal", "City you live in")}</span>
            <input required maxLength={80} className={field} value={form.city} onChange={set("city")} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className={labelText}>{l("Agama", "Religion")}</span>
              <input required maxLength={40} className={field} value={form.religion} onChange={set("religion")} /></label>
            <label className="block"><span className={labelText}>{l("Status", "Marital status")}</span>
              <select required className={field} value={form.maritalStatus} onChange={set("maritalStatus")}>
                <option value="">{l("Pilih", "Choose")}</option>
                {MARITAL.map((m) => <option key={m.value} value={m.value}>{m.label[lang]}</option>)}
              </select></label>
          </div>
          <label className="block"><span className={labelText}>{l("Pasangan seperti apa yang kamu cari? (boleh dikosongkan)", "What kind of partner are you looking for? (optional)")}</span>
            <textarea maxLength={1000} className={`${field} h-24 py-3`} value={form.note} onChange={set("note")} /></label>
          <input tabIndex={-1} aria-hidden="true" autoComplete="off" name="website" className="hidden" value={form.website} onChange={set("website")} />
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-[#F6F8FC] p-4 text-[13px] leading-relaxed text-[#52617C]">
            <input required type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#0B3A86]" />
            <span>
              {l(`Saya mengisi data ini sendiri dan setuju Jodohmu menyimpannya serta menghubungi saya. Saya paham bahwa Jodohmu dapat memberi ${agentName} biaya referensi jika perjodohan berhasil, dan bahwa ${agentName} bisa melihat nama depan saya serta sejauh mana prosesnya.`,
                `I'm filling this in myself, and I agree that Jodohmu may store my details and contact me. I understand that Jodohmu may pay ${agentName} a referral fee if a match succeeds, and that ${agentName} can see my first name and how far the process has got.`)}{" "}
              <Link href="/privacy" target="_blank" className="font-semibold text-[#0B3A86] underline">{l("Kebijakan privasi", "Privacy policy")}</Link>
            </span>
          </label>
          {error && <p role="alert" className="rounded-xl bg-[#FFF5F8] px-4 py-3 text-[13px] text-[#9B2242]">{error}</p>}
          <button disabled={state === "sending"} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#9B2242] text-[15px] font-bold text-white disabled:opacity-60">
            {state === "sending" && <Loader2 className="h-5 w-5 animate-spin" />}{l("Kirim data saya", "Send my details")}
          </button>
        </form>
      </section>
    </AgentShell>
  );
}
