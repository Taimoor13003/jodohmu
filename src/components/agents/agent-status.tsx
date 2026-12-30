"use client";

import { useLanguage } from "@/context/LanguageContext";
import { REFERRAL_STATUSES, type AgentStatusRow } from "@/lib/agents";
import { AgentShell, cardClass, heroStyle } from "./agent-shell";

const rupiah = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;

// An agent's private page: how far each person they suggested has got, and what they have earned
export function AgentStatus({ name, rate, link, rows }: { name: string; rate: number; link: string; rows: AgentStatusRow[] }) {
  const { lang } = useLanguage();
  const l = (id: string, en: string) => (lang === "id" ? id : en);
  const total = (paid: boolean) => rows.reduce((sum, r) => sum + (r.commission && r.paid === paid ? r.commission : 0), 0);
  return (
    <AgentShell>
      <section className={cardClass}>
        <div className="px-6 pb-7 pt-8 text-white" style={heroStyle}>
          <h1 className="text-[26px] font-extrabold leading-tight">{l(`Halo, ${name}`, `Hello, ${name}`)}</h1>
          <p className="mt-2 text-[14px] leading-relaxed text-white/85">
            {l(`Untuk orang baru yang kamu ajak, komisimu ${rate}% dari yang dibayar klien, setelah perjodohan berhasil dan pembayaran terakhir kami terima.`,
              `For new people you suggest, you earn ${rate}% of what the client paid, once the match succeeds and we have received the final payment.`)}
          </p>
          <dl className="mt-5 grid grid-cols-2 gap-3">
            {[[l("Akan dibayar", "To be paid"), total(false)], [l("Sudah dibayar", "Paid"), total(true)]].map(([label, amount]) => (
              <div key={label} className="rounded-2xl bg-white/10 px-4 py-3">
                <dt className="text-[12px] text-white/75">{label}</dt>
                <dd className="text-[17px] font-bold tabular-nums">{rupiah(Number(amount))}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="px-5 py-6 sm:px-6">
          <h2 className="text-[15px] font-bold text-[#102B61]">{l("Orang yang kamu ajak", "People you suggested")}</h2>
          {rows.length === 0 ? (
            <p className="mt-2 text-[14px] leading-relaxed text-[#52617C]">{l("Belum ada. Kirim link di bawah ke orang yang serius ingin menikah.", "Nobody yet. Send the link below to someone who is serious about marriage.")}</p>
          ) : (
            <ul className="mt-2 divide-y divide-[#E6EAF5]">
              {rows.map((r, i) => {
                const s = REFERRAL_STATUSES.find((x) => x.value === r.status)!;
                return (
                  <li key={i} className="flex items-center justify-between gap-3 py-3">
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] font-semibold text-[#102B61]">{r.firstName}</span>
                      <span className="text-[12.5px] text-[#66748F]">{new Date(r.date).toLocaleDateString(lang === "id" ? "id-ID" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" })}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[12px] font-bold ${r.status === "closed" ? "border-slate-200 bg-slate-100 text-slate-600" : s.tone}`}>{s.label[lang]}</span>
                      {r.commission !== null && <span className="mt-1 block text-[12.5px] tabular-nums text-[#52617C]">{rupiah(r.commission)} · {r.paid ? l("dibayar", "paid") : l("akan dibayar", "to be paid")}</span>}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="mt-5 rounded-2xl bg-[#F6F8FC] p-4">
            <p className="text-[13px] font-semibold text-[#102B61]">{l("Link untuk orang yang kamu ajak", "Link for people you suggest")}</p>
            <p className="mt-1 select-all break-all text-[14px] text-[#0B3A86]">{link}</p>
            <p className="mt-2 text-[13px] leading-relaxed text-[#52617C]">{l("Mereka harus mengisinya sendiri dan tidak membayar apa pun. Jangan memaksa, dan jangan meminta dokumen atau uang dari mereka.",
              "They must fill it in themselves and pay nothing. Never pressure anyone, and never ask them for documents or money.")}</p>
          </div>
        </div>
      </section>
      <p className="mt-5 text-center text-[12.5px] text-[#66748F]">{l("Halaman ini pribadi. Jangan bagikan ke orang lain.", "This page is private. Please don't share it.")}</p>
    </AgentShell>
  );
}
