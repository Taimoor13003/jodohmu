import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MarkdownArticle } from "@/components/blog/markdown-article";
import { blogPosts } from "@/lib/blog-posts";
import { absoluteUrl, languageAlternates, siteUrl } from "@/lib/i18n-routes";
import apaItuJodohmu from "@/content/blog/apa-itu-jodohmu.json";
import apakahBiroJodoh from "@/content/blog/apakah-biro-jodoh-menjamin-jodoh.json";
import caraKerjaJodohmu from "@/content/blog/cara-kerja-jodohmu.json";
import datingAppVsBiroJodoh from "@/content/blog/dating-app-vs-biro-jodoh.json";
import howToFindALifePartner from "@/content/blog/how-to-find-a-life-partner.json";
import internationalMarriage from "@/content/blog/international-marriage-facilitation.json";
import joble from "@/content/blog/joble-jodohmu-table.json";
import keuanganMuslim from "@/content/blog/keuangan-muslim-amanah-rezeki.json";
import paketDiamond from "@/content/blog/paket-diamond-jodohmu.json";
import paketPearl from "@/content/blog/paket-pearl-jodohmu.json";
import paketRuby from "@/content/blog/paket-ruby-jodohmu.json";
import perkenalanPertama from "@/content/blog/perkenalan-pertama-dan-keluarga.json";
import registrasi from "@/content/blog/registrasi-jodohmu.json";
import menikahLagi from "@/content/blog/menikah-lagi-setelah-cerai.json";
import stigmaJanda from "@/content/blog/stigma-janda-di-indonesia.json";
import trenWna from "@/content/blog/tren-menikah-dengan-wna.json";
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

// English twins of the Indonesian posts, keyed by Indonesian slug. The URL comes
// from enSlug in blog-posts.ts; title and description are the search snippet.
// English-only guides (enOnly) are keyed by their /en/blog URL and have no "id" half.
type ArticleJson = typeof apaItuJodohmu;
type EnglishPost = { content: ArticleJson; title: string; description: string; keywords?: string[] };

const englishPosts: Record<string, EnglishPost> = {
  "/en/blog/marrying-in-indonesia-as-a-foreigner": {
    content: marryingInIndonesia as unknown as ArticleJson,
    title: "Marrying in Indonesia as a Foreigner: Documents and Steps",
    description: "How a foreigner marries in Indonesia: the documents, the embassy letter, KUA or civil registry, visas, costs, the common mistakes, and the good and hard sides.",
    keywords: ["marrying in Indonesia as a foreigner", "how to marry an Indonesian", "documents to marry in Indonesia", "certificate of no impediment Indonesia", "KUA marriage foreigner", "marry an Indonesian woman", "Indonesia marriage requirements for foreigners"],
  },
  "/en/blog/marry-an-indonesian-from-pakistan": {
    content: marryIndonesianPakistan as unknown as ArticleJson,
    title: "Marrying an Indonesian as a Pakistani: NOC and Documents",
    description: "How a Pakistani marries in Indonesia: the Pakistan Embassy NOC checklist, MOFA attestation, visa, second marriage rules, and bringing your wife to Pakistan.",
    keywords: ["marry in Indonesia as a Pakistani", "Pakistani marrying Indonesian", "NOC for marriage Pakistan Embassy Jakarta", "marry Indonesian girl from Pakistan", "Indonesian wife Pakistan visa", "Indonesia visa for Pakistani"],
  },
  "/en/blog/marry-an-indonesian-from-saudi-arabia": {
    content: marryIndonesianSaudiArabia as unknown as ArticleJson,
    title: "Marrying an Indonesian from Saudi Arabia: Permit and Papers",
    description: "For Saudi citizens and expats in the Kingdom: the Interior Ministry marriage permit, who can't get one, health tests, papers, visas and family life afterwards.",
    keywords: ["Saudi marrying Indonesian", "Saudi marriage permit foreigner", "marry Indonesian from Saudi Arabia", "Saudi permission to marry non-Saudi", "Indonesian wife Saudi Arabia", "expat in Saudi marry Indonesian"],
  },
  "/en/blog/marry-an-indonesian-from-the-uae": {
    content: marryIndonesianUae as unknown as ArticleJson,
    title: "Marrying an Indonesian from the UAE: Emiratis and Expats",
    description: "For Emiratis and expats in Dubai or Abu Dhabi: which embassy gives your papers, attestation without apostille, where to marry, and sponsoring your spouse.",
    keywords: ["marry Indonesian from UAE", "Emirati marrying Indonesian", "expat in Dubai marry Indonesian", "Indonesian wife UAE visa", "marriage certificate attestation Indonesia UAE", "marry in Indonesia from Dubai"],
  },
  "/en/blog/marry-an-indonesian-from-turkey": {
    content: marryIndonesianTurkey as unknown as ArticleJson,
    title: "Marrying an Indonesian as a Turkish Citizen: Full Guide",
    description: "How a Turk marries an Indonesian: evlenme ehliyet belgesi, visa-free entry limits, reporting within 30 days, marrying in Turkey and the residence permit.",
    keywords: ["Turkish man marrying Indonesian", "marry Indonesian from Turkey", "evlenme ehliyet belgesi Endonezya", "Endonezyalı ile evlilik", "Turkish Embassy Jakarta marriage", "Indonesian wife Turkey residence permit"],
  },
  "/en/blog/marry-an-indonesian-from-the-usa": {
    content: marryIndonesianUsa as unknown as ArticleJson,
    title: "Marrying an Indonesian as an American: Steps and Spouse Visa",
    description: "How a US citizen marries in Indonesia: the $50 embassy statement, the religion rule, documents, spouse visa costs and timing, scams, and the good and hard sides.",
    keywords: ["American marrying Indonesian", "marry an Indonesian as a US citizen", "US Embassy Jakarta marriage", "certificate of no impediment US Embassy Jakarta", "Indonesian spouse visa USA", "K-1 visa Indonesia"],
  },
  "/en/blog/marry-an-indonesian-from-india": {
    content: marryIndonesianIndia as unknown as ArticleJson,
    title: "Marrying an Indonesian as an Indian: Papers and OCI Card",
    description: "How an Indian citizen marries an Indonesian: single status certificate, embassy NOC, registering the marriage so India accepts it, X-2 visa and OCI card.",
    keywords: ["Indian marrying Indonesian", "marry an Indonesian from India", "NOC for marriage Indian Embassy Jakarta", "Indian man Indonesian woman marriage", "OCI card Indonesian wife", "Foreign Marriage Act Indonesia"],
  },
  "/en/blog/marry-an-indonesian-from-australia": {
    content: marryIndonesianAustralia as unknown as ArticleJson,
    title: "Marrying an Indonesian as an Australian: CNI and Visa Costs",
    description: "How an Australian marries in Indonesia: the CNI and which consulate to use, whether Australia recognises it, 2026 partner visa costs and waiting times.",
    keywords: ["Australian marrying Indonesian", "getting married in Bali Australian", "CNI Indonesia Australian", "certificate of no impediment Bali", "partner visa Indonesian wife Australia", "partner visa cost 2026"],
  },
  "/en/blog/marry-an-indonesian-from-the-maldives": {
    content: marryIndonesianMaldives as unknown as ArticleJson,
    title: "Marrying an Indonesian from the Maldives: Papers and Rules",
    description: "How a Maldivian marries an Indonesian: Family Court approval first, the registration deadline, the MVR 15,000 rule, marriage visa, and advice for expats.",
    keywords: ["Maldivian marrying Indonesian", "marry an Indonesian from the Maldives", "Family Court Maldives foreign marriage", "register overseas marriage Maldives", "Maldives marriage visa", "Indonesian wife Maldives"],
  },
  "/en/blog/marry-an-indonesian-from-morocco": {
    content: marryIndonesianMorocco as unknown as ArticleJson,
    title: "Marrying an Indonesian as a Moroccan: Papers and Residence",
    description: "How a Moroccan marries an Indonesian: single status papers, Moudawana rules, the three-month deposit, marrying in Morocco and the spouse residence card.",
    keywords: ["Moroccan marrying Indonesian", "marry an Indonesian from Morocco", "mariage marocain indonésienne", "mariage mixte Maroc Indonésie", "Moroccan Embassy Jakarta marriage", "Moudawana marriage abroad"],
  },
  "/blog/menikah-lagi-setelah-cerai": {
    content: menikahLagi as ArticleJson,
    title: "Remarrying After Divorce: Rules, Documents and Guidance",
    description: "Remarrying after divorce in Indonesia: waiting periods, KUA and civil registry documents, what faiths say, children, and how Jodohmu supports divorced people.",
    keywords: ["remarrying after divorce", "remarriage after divorce", "how to remarry after divorce", "remarry in Indonesia", "waiting period after divorce Indonesia", "iddah after divorce", "matchmaker for divorced people", "divorced woman marry foreigner Indonesia"],
  },
  "/blog/dating-app-vs-biro-jodoh": {
    content: datingAppVsBiroJodoh as ArticleJson,
    title: "Dating Apps vs Matchmaking: Which Leads to Marriage?",
    description: "An honest comparison of dating apps, searching on your own and human-guided matchmaking for people who want to marry, and how a serious introduction differs from dating.",
    keywords: ["dating apps vs matchmaking", "matchmaker vs dating app", "matchmaking for marriage", "find a serious partner", "Indonesian matchmaker"],
  },
  "/blog/cara-kerja-jodohmu": {
    content: caraKerjaJodohmu as ArticleJson,
    title: "How Jodohmu Works: Verification, Meetings and Safeguards",
    description: "The Jodohmu process step by step: first conversation, candidate verification, private introductions, supported Joble meetings and the privacy safeguards at every stage.",
    keywords: ["how matchmaking works", "matchmaker verification", "Jodohmu process", "Indonesian matchmaking service", "verified introductions"],
  },
  "/blog/perkenalan-pertama-dan-keluarga": {
    content: perkenalanPertama as ArticleJson,
    title: "First Introductions and Family: A Preparation Guide",
    description: "How to prepare for a first introduction: questions worth asking, mistakes to avoid and how to involve parents without making things tense.",
    keywords: ["first introduction for marriage", "meeting a potential spouse", "involving parents in marriage", "questions to ask a potential spouse"],
  },
  "/blog/apakah-biro-jodoh-menjamin-jodoh": {
    content: apakahBiroJodoh as ArticleJson,
    title: "Does a Matchmaker Guarantee a Match? Honest Expectations",
    description: "What a matchmaker can and can't promise, the warning signs of marriage guarantees, questions to ask before signing up and how to judge whether a service is worth it.",
    keywords: ["does a matchmaker guarantee a match", "matchmaker guarantee", "matchmaking agency red flags", "is a matchmaker worth it"],
  },
  "/blog/tren-menikah-dengan-wna": {
    content: trenWna as ArticleJson,
    title: "Indonesian Women Marrying Foreigners: What the Data Shows",
    description: "Are more Indonesian women marrying foreigners? The official data, the most common partner nationalities, the reasons, the stigma, and how to prepare before marrying across borders.",
    keywords: ["marry an Indonesian woman", "Indonesian women marrying foreigners", "mixed marriage Indonesia", "marriage to a foreigner in Indonesia"],
  },
  "/blog/cara-mencari-pasangan-hidup": {
    content: howToFindALifePartner as ArticleJson,
    title: "How to Find a Life Partner for Marriage: A Practical Guide",
    description: "A practical guide for anyone of any faith who wants to marry: where to search, how to tell who is serious, how to avoid romance scams, and what to know about finding a partner from Indonesia.",
    keywords: ["how to find a life partner", "how to find a partner for marriage", "find a wife", "find a husband", "matchmaking service", "marry an Indonesian", "Indonesian matchmaker"],
  },
  "/blog/stigma-janda-di-indonesia": {
    content: stigmaJanda as ArticleJson,
    title: "Widows and Divorcees in Indonesia: Stigma and Remarriage",
    description: "Why the word janda (a widowed or divorced woman) weighs so heavily in Indonesia, why so many hesitate to marry again, and how we can treat them with honour.",
    keywords: ["janda Indonesia", "remarriage Indonesia", "divorced women Indonesia", "widow remarriage"],
  },
  "/blog/keuangan-muslim-amanah-rezeki": {
    content: keuanganMuslim as ArticleJson,
    title: "Muslim Finances: Wealth as Amanah and Rizq",
    description: "A reflection on lawful effort, simple living and stewardship of wealth in Islam, and how couples preparing for marriage can talk about money honestly.",
    keywords: ["Muslim finances", "amanah wealth Islam", "rizq", "money before marriage Islam"],
  },
  "/blog/international-marriage-facilitation": {
    content: internationalMarriage as ArticleJson,
    title: "How to Marry an Indonesian Partner | International Matchmaking",
    description: "Jodohmu's personal international matchmaking service for foreign nationals seeking an Indonesian spouse: discovery call, Safar and Amanah packages, verification, guided introductions and meetings in Indonesia.",
    keywords: ["international matchmaking Indonesia", "marry an Indonesian", "Indonesian spouse", "cross-border marriage", "Safar package", "Amanah package"],
  },
  "/blog/registrasi-jodohmu": {
    content: registrasi as ArticleJson,
    title: "Jodohmu Registration: Join the Private Introduction Pool",
    description: "A simple first step from Rp500k: register with Jodohmu and stay open to a suitable introduction through the private pool, without an active support service.",
  },
  "/blog/apa-itu-jodohmu": {
    content: apaItuJodohmu as ArticleJson,
    title: "What Is Jodohmu? A Personal Matchmaking Service in Indonesia",
    description: "How Jodohmu works: human matchmakers, verified candidates, family involvement and planned meetings for people of every faith who want to marry.",
    keywords: ["Jodohmu", "matchmaking Indonesia", "Indonesian matchmaker", "marriage matchmaking service"],
  },
  "/blog/paket-diamond-jodohmu": {
    content: paketDiamond as ArticleJson,
    title: "Jodohmu Diamond Package: Private Matchmaking for Marriage",
    description: "The Diamond package: a private search strategy with a senior matchmaker, a personal concierge, three Diamond Joble meetings and twelve months of support.",
  },
  "/blog/paket-ruby-jodohmu": {
    content: paketRuby as ArticleJson,
    title: "Jodohmu Ruby Package: A Deeper Matchmaking Process",
    description: "The Ruby package: six months of guidance, deeper verification, two Ruby Joble meetings and help arranging family meetings.",
  },
  "/blog/paket-pearl-jodohmu": {
    content: paketPearl as ArticleJson,
    title: "Jodohmu Pearl Package: A Clear First Step Toward Marriage",
    description: "The Pearl package: three months of guidance, a profile built with our team, verification, weekly updates and one Pearl Joble meeting.",
  },
  "/blog/joble-jodohmu-table": {
    content: joble as ArticleJson,
    title: "Joble: A Planned Meeting for Marriage",
    description: "How a Joble works: a private, marriage-focused meeting with a format, guests, facilitator and food that fit your Jodohmu package. Open to every faith.",
  },
};

const findPost = (slug: string) => blogPosts.find((post) => post.enSlug === `/en/blog/${slug}`);

export const dynamicParams = false;

export function generateStaticParams() {
  return blogPosts.filter((post) => post.enSlug && englishPosts[post.slug]).map((post) => ({ slug: post.enSlug!.replace("/en/blog/", "") }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const post = findPost(params.slug);
  const english = post && englishPosts[post.slug];
  if (!post || !english) return {};
  const url = absoluteUrl(post.enSlug!);
  const image = post.heroImage ? absoluteUrl(post.heroImage) : `${siteUrl}/jodohmu-logo.png`;
  return {
    title: english.title,
    description: english.description,
    keywords: english.keywords,
    alternates: languageAlternates(post.slug, "en"),
    openGraph: {
      title: english.content.en.title,
      description: english.description,
      url,
      type: "article",
      locale: "en_US",
      images: [{ url: image, alt: english.content.en.heroImageAlt ?? english.content.en.title }],
      publishedTime: post.datePublished,
      modifiedTime: post.dateModified,
    },
    twitter: { card: "summary_large_image", title: english.title, description: english.description, images: [image] },
  };
}

export default function Page({ params }: { params: { slug: string } }) {
  const post = findPost(params.slug);
  const english = post && englishPosts[post.slug];
  if (!post || !english) notFound();
  const article = english.content.en;
  const url = absoluteUrl(post.enSlug!);
  const image = post.heroImage ? absoluteUrl(post.heroImage) : `${siteUrl}/jodohmu-logo.png`;

  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: article.title,
    description: article.summary,
    inLanguage: "en",
    datePublished: post.datePublished,
    dateModified: post.dateModified,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
    image: [image],
    author: { "@type": "Organization", name: "Jodohmu", url: siteUrl },
    publisher: { "@type": "Organization", name: "Jodohmu", url: siteUrl, logo: { "@type": "ImageObject", url: `${siteUrl}/jodohmu-logo.png` } },
  };
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/en` },
      { "@type": "ListItem", position: 2, name: "Blog", item: `${siteUrl}/en/blog` },
      { "@type": "ListItem", position: 3, name: article.title, item: url },
    ],
  };
  const faqs = "faqs" in article && Array.isArray(article.faqs) ? (article.faqs as { question: string; answer: string }[]) : [];
  const faqSchema = faqs.length
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faqs.map((faq) => ({ "@type": "Question", name: faq.question, acceptedAnswer: { "@type": "Answer", text: faq.answer } })),
      }
    : null;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      {faqSchema && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />}
      <MarkdownArticle content={english.content} relatedSlug={post.slug} />
    </>
  );
}
