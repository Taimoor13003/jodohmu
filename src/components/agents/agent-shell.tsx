"use client";

import Image from "next/image";
import { useLanguage } from "@/context/LanguageContext";
import LogoIcon from "@/assets/jodohmu-logo.png";

// Frame shared by an agent's signup page and their private status page
export function AgentShell({ children }: { children: React.ReactNode }) {
  const { lang, setLang } = useLanguage();
  return (
    <main className="min-h-screen" style={{ background: "linear-gradient(180deg, #FDEFF3 0%, #FFFFFF 40%, #F1F5FF 100%)" }}>
      <div className="mx-auto w-full max-w-md px-4 pb-10 pt-6 sm:px-5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Image src={LogoIcon} alt="" width={36} height={36} className="h-9 w-9 object-contain" priority />
            <span className="text-lg font-extrabold tracking-tight text-[#102B61]">Jodohmu</span>
          </span>
          <button type="button" onClick={() => setLang(lang === "id" ? "en" : "id")}
            className="h-9 rounded-full bg-white px-3.5 text-[13px] font-semibold text-[#0B3A86] ring-1 ring-[#D6DCEA]">
            {lang === "id" ? "English" : "Bahasa Indonesia"}
          </button>
        </div>
        <div className="pt-6">{children}</div>
      </div>
    </main>
  );
}

export const cardClass = "overflow-hidden rounded-3xl bg-white shadow-[0_24px_60px_-24px_rgba(16,43,97,0.35)] ring-1 ring-[#E6EAF5]";
export const heroStyle = { background: "linear-gradient(135deg, #0B3A86 0%, #4C1F35 62%, #9B2242 100%)" };
