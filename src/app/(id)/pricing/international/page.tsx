import type { Metadata } from "next";
import { InternationalPricing, internationalPricingSchema, internationalShareImage } from "@/components/pricing/international-pricing";
import { languageAlternates, siteUrl } from "@/lib/i18n-routes";
import { formatUsd, internationalPrices } from "@/lib/international-prices";

// Re-render hourly so the 1 January price change shows without a redeploy
export const revalidate = 3600;

const title = "Biro Jodoh Internasional untuk WNA — Paket & Harga";
const baseDescription =
  "Biro jodoh bagi WNA yang ingin menikah dengan pasangan Indonesia terverifikasi. Perkenalan online didampingi, bertemu di Indonesia. ";

export function generateMetadata(): Metadata {
  const description = `${baseDescription}Mulai ${formatUsd(internationalPrices().current.safar)}.`;
  return {
    title,
    description,
    openGraph: {
      title: `${title} | Jodohmu`,
      description,
      url: `${siteUrl}/pricing/international`,
      type: "website",
      locale: "id_ID",
      images: [internationalShareImage("Perjodohan internasional bersama Jodohmu")],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | Jodohmu`,
      description,
      images: [internationalShareImage("Perjodohan internasional bersama Jodohmu").url],
    },
    alternates: languageAlternates("/pricing/international", "id"),
  };
}

export default function InternationalPricingPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(internationalPricingSchema("id")) }} />
      <InternationalPricing lang="id" />
    </>
  );
}
