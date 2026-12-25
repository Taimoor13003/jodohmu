import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MarkdownArticle } from "@/components/blog/markdown-article";
import { blogPosts } from "@/lib/blog-posts";
import { absoluteUrl, languageAlternates, siteUrl } from "@/lib/i18n-routes";
import marryingInIndonesia from "@/content/blog/marrying-in-indonesia-as-a-foreigner.json";
import marryIndonesianPakistan from "@/content/blog/marry-an-indonesian-from-pakistan.json";
import marryIndonesianSaudiArabia from "@/content/blog/marry-an-indonesian-from-saudi-arabia.json";
import marryIndonesianUae from "@/content/blog/marry-an-indonesian-from-the-uae.json";
import marryIndonesianTurkey from "@/content/blog/marry-an-indonesian-from-turkey.json";
import marryIndonesianUsa from "@/content/blog/marry-an-indonesian-from-the-usa.json";
import marryIndonesianIndia from "@/content/blog/marry-an-indonesian-from-india.json";
import marryIndonesianAustralia from "@/content/blog/marry-an-indonesian-from-australia.json";
import marryIndonesianMaldives from "@/content/blog/marry-an-indonesian-from-the-maldives.json";
import marryIndonesianMorocco from "@/content/blog/marry-an-indonesian-from-morocco.json";

// Indonesian half of the marriage guides (general + per country), keyed by slug.
// Other Indonesian posts have their own folder next to this one, which wins over [slug].
type Section = { heading: string; paragraphs: string[]; list?: string[]; image?: string; imageAlt?: string };
type Article = Omit<typeof marryingInIndonesia.id, "sections"> & { sections: Section[] };
type Guide = { content: Record<"id" | "en", Article>; title: string; description: string; keywords: string[] };

const guides: Record<string, Guide> = {
  "/blog/menikah-dengan-wna-di-indonesia": {
    content: marryingInIndonesia,
    title: "Menikah dengan WNA di Indonesia: Syarat dan Dokumen",
    description: "Syarat menikah dengan WNA di KUA dan Catatan Sipil: dokumen WNI dan WNA, surat CNI dari kedutaan, biaya, izin tinggal, dan perjanjian harta.",
    keywords: ["menikah dengan WNA", "syarat menikah dengan WNA", "dokumen menikah dengan WNA di KUA", "perkawinan campuran", "surat CNI kedutaan", "syarat nikah dengan orang asing", "visa E31A"],
  },
  "/blog/menikah-dengan-orang-pakistan": {
    content: marryIndonesianPakistan,
    title: "Menikah dengan Orang Pakistan: Syarat dan Dokumen",
    description: "Syarat menikah dengan orang Pakistan di Indonesia: NOC Kedutaan Pakistan di Jakarta, dokumen calon istri WNI, visa, izin istri pertama, dan hidup di sana.",
    keywords: ["menikah dengan orang Pakistan", "syarat menikah dengan orang Pakistan", "NOC Kedutaan Pakistan Jakarta", "suami orang Pakistan", "pria Pakistan menikah dengan wanita Indonesia", "dokumen nikah WNA Pakistan"],
  },
  "/blog/menikah-dengan-orang-arab-saudi": {
    content: marryIndonesianSaudiArabia,
    title: "Menikah dengan Orang Arab Saudi: Izin dan Dokumen",
    description: "Sebelum menikah dengan orang Arab Saudi, cek izin dari Kementerian Dalam Negerinya. Panduan dokumen, tes kesehatan, visa istri, dan bahaya kawin kontrak.",
    keywords: ["menikah dengan orang Arab", "menikah dengan orang Arab Saudi", "syarat menikah dengan orang Saudi", "izin menikah pemerintah Saudi", "istri orang Arab Saudi", "kawin kontrak Puncak", "menikah dengan pria Arab"],
  },
  "/blog/menikah-dengan-orang-uni-emirat-arab": {
    content: marryIndonesianUae,
    title: "Menikah dengan Orang Dubai (UEA): Dokumen dan Visa",
    description: "Calon Anda tinggal di Dubai atau Abu Dhabi? Pelajari surat yang ia perlukan, legalisasi, menikah di Indonesia, lapor nikah ke KBRI, dan visa keluarga.",
    keywords: ["menikah dengan orang Dubai", "menikah dengan orang Uni Emirat Arab", "menikah di Dubai WNI", "lapor nikah KBRI Abu Dhabi", "visa istri Dubai", "menikah dengan ekspatriat Dubai", "legalisasi buku nikah UEA"],
  },
  "/blog/menikah-dengan-orang-turki": {
    content: marryIndonesianTurkey,
    title: "Menikah dengan Orang Turki: Syarat dan Dokumen",
    description: "Syarat menikah dengan orang Turki di Indonesia atau di Turki: evlenme ehliyet belgesi, Surat Pengantar Menikah KBRI Ankara, lapor 30 hari, dan izin tinggal.",
    keywords: ["menikah dengan orang Turki", "syarat menikah dengan orang Turki", "dokumen menikah di Turki WNI", "Surat Pengantar Menikah KBRI Ankara", "suami orang Turki", "evlenme ehliyet belgesi", "izin tinggal keluarga Turki"],
  },
  "/blog/menikah-dengan-orang-amerika": {
    content: marryIndonesianUsa,
    title: "Menikah dengan Orang Amerika: Syarat dan Visa",
    description: "Cara menikah dengan orang Amerika di Indonesia: surat pernyataan Kedutaan AS, dokumen, visa I-130 atau K-1, biaya, lama proses, dan hak Anda sebagai pasangan.",
    keywords: ["menikah dengan orang Amerika", "syarat menikah dengan orang Amerika", "menikah dengan bule Amerika", "visa K-1 Indonesia", "visa istri Amerika", "I-130 Indonesia", "surat Kedutaan AS untuk menikah"],
  },
  "/blog/menikah-dengan-orang-india": {
    content: marryIndonesianIndia,
    title: "Menikah dengan Orang India: Syarat dan Dokumen",
    description: "Syarat menikah dengan orang India: surat status lajang, NOC Kedutaan India di Jakarta, KUA atau Catatan Sipil, pencatatan yang benar di India, visa, dan OCI.",
    keywords: ["menikah dengan orang India", "syarat menikah dengan orang India", "NOC Kedutaan India Jakarta", "suami orang India", "visa istri India", "kartu OCI pasangan", "menikah di India WNI"],
  },
  "/blog/menikah-dengan-orang-australia": {
    content: marryIndonesianAustralia,
    title: "Menikah dengan Orang Australia: CNI dan Visa",
    description: "Syarat menikah dengan orang Australia di Indonesia: surat CNI, menikah di Bali, biaya dan lama visa pasangan 2026, serta pengakuan di Australia.",
    keywords: ["menikah dengan orang Australia", "syarat menikah dengan orang Australia", "menikah dengan bule Australia", "CNI Australia Bali", "visa pasangan Australia biaya", "visa 309 Indonesia", "partner visa Australia"],
  },
  "/blog/menikah-dengan-orang-maladewa": {
    content: marryIndonesianMaldives,
    title: "Menikah dengan Orang Maladewa: Syarat Dokumen",
    description: "Syarat menikah dengan orang Maladewa (Maldives): persetujuan Family Court di Malé, akad di KUA, legalisasi dokumen, batas daftar enam bulan, dan visa nikah.",
    keywords: ["menikah dengan orang Maladewa", "menikah dengan orang Maldives", "syarat menikah di Maladewa", "suami orang Maldives", "visa nikah Maladewa", "Family Court Maldives", "TKI Maldives menikah"],
  },
  "/blog/menikah-dengan-orang-maroko": {
    content: marryIndonesianMorocco,
    title: "Menikah dengan Orang Maroko: Syarat dan Dokumen",
    description: "Syarat menikah dengan orang Maroko di Indonesia atau di Maroko: surat bujang, apostille, batas lapor tiga bulan ke konsulat, izin hakim, dan izin tinggal istri.",
    keywords: ["menikah dengan orang Maroko", "syarat menikah dengan orang Maroko", "menikah di Maroko WNI", "suami orang Maroko", "Moudawana", "dokumen nikah WNA Maroko", "izin tinggal Maroko istri"],
  },
};

const findPost = (slug: string) => blogPosts.find((post) => post.slug === `/blog/${slug}` && guides[post.slug]);

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(guides).map((path) => ({ slug: path.replace("/blog/", "") }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const post = findPost(params.slug);
  if (!post) return {};
  const guide = guides[post.slug];
  const article = guide.content.id;
  const image = absoluteUrl(article.heroImage);
  return {
    title: guide.title,
    description: guide.description,
    keywords: guide.keywords,
    alternates: languageAlternates(post.slug, "id"),
    openGraph: {
      title: article.title,
      description: guide.description,
      url: absoluteUrl(post.slug),
      type: "article",
      locale: "id_ID",
      images: [{ url: image, alt: article.heroImageAlt }],
      publishedTime: post.datePublished,
      modifiedTime: post.dateModified,
    },
    twitter: { card: "summary_large_image", title: guide.title, description: guide.description, images: [image] },
  };
}

export default function Page({ params }: { params: { slug: string } }) {
  const post = findPost(params.slug);
  if (!post) notFound();
  const { content } = guides[post.slug];
  const article = content.id;
  const url = absoluteUrl(post.slug);

  const schemas = [
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: article.title,
      description: article.summary,
      inLanguage: "id",
      datePublished: post.datePublished,
      dateModified: post.dateModified,
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      url,
      image: [absoluteUrl(article.heroImage)],
      author: { "@type": "Organization", name: "Jodohmu", url: siteUrl },
      publisher: { "@type": "Organization", name: "Jodohmu", url: siteUrl, logo: { "@type": "ImageObject", url: `${siteUrl}/jodohmu-logo.png` } },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Beranda", item: siteUrl },
        { "@type": "ListItem", position: 2, name: "Blog", item: `${siteUrl}/blog` },
        { "@type": "ListItem", position: 3, name: article.title, item: url },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: article.faqs.map((faq) => ({ "@type": "Question", name: faq.question, acceptedAnswer: { "@type": "Answer", text: faq.answer } })),
    },
  ];

  return (
    <>
      {schemas.map((schema) => (
        <script key={schema["@type"]} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      ))}
      <MarkdownArticle content={content} relatedSlug={post.slug} />
    </>
  );
}
