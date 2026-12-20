import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

// Both homepages, each in its own language: one small card telling visitors from abroad that Jodohmu also serves them.
// Kept small on purpose: the homepage is mainly for people in Indonesia. It floats across the line between the About section and the locations section: it takes up no height of its own, so the two sections touch and the card is split 50/50 over the seam. The homepage adds room for it in both sections on small screens.
const copy = {
  en: {
    label: "Living abroad?",
    title: "Meet an Indonesian partner who is serious about marriage.",
    body: "Our international matchmaking service introduces you to verified Indonesian singles, wherever in the world you live.",
    cta: "International packages",
    href: "/en/pricing/international",
    alt: "An international client meeting a potential spouse and her parents in Indonesia",
  },
  id: {
    label: "Tinggal di luar negeri?",
    title: "Temukan pasangan dari Indonesia yang serius menikah.",
    body: "Layanan perjodohan internasional kami memperkenalkan Anda dengan calon pasangan Indonesia yang terverifikasi, di mana pun Anda tinggal.",
    cta: "Paket internasional",
    href: "/pricing/international",
    alt: "Klien internasional bertemu calon pasangan dan orang tuanya di Indonesia",
  },
};

export function InternationalSection({ lang }: { lang: "id" | "en" }) {
  const c = copy[lang];
  return (
    <section aria-labelledby="international-heading" className="relative z-10 h-0 px-4">
      <div className="mx-auto max-w-5xl -translate-y-1/2 rounded-[28px] bg-gradient-to-r from-[#f26d9b] via-[#c98bd0] to-[#5f8fe6] p-[1.5px] shadow-[0_24px_60px_rgba(24,51,111,.18)]">
        <div className="flex flex-col gap-5 rounded-[27px] bg-white/95 p-5 backdrop-blur sm:flex-row sm:items-center sm:gap-6 sm:p-4 sm:pr-6">
          <div className="flex items-center gap-4 sm:gap-5">
            <div className="relative shrink-0">
              <Image
                src="/images/blog/international-marriage-indonesia-hero.png"
                alt={c.alt}
                width={1672}
                height={941}
                sizes="(min-width: 640px) 400px, 220px"
                className="h-20 w-20 rounded-2xl object-cover object-[35%_center] sm:h-28 sm:w-44"
              />
            </div>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#c62d5c]">{c.label}</p>
              <h2 id="international-heading" className="mt-1 font-serif text-xl font-bold leading-snug text-[#102457] sm:text-2xl">
                {c.title}
              </h2>
              <p className="mt-1 hidden text-sm text-[#52627f] md:block">
                {c.body}
              </p>
            </div>
          </div>
          <Link
            href={c.href}
            className="inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-[#c62d5c] to-[#9B2242] px-6 py-3 text-sm font-bold text-white shadow-[0_10px_24px_rgba(155,34,66,.28)] transition hover:brightness-110 sm:ml-auto"
          >
            {c.cta} <ArrowRight className="ml-1.5 h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
