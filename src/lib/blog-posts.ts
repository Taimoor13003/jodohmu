export type BlogPost = {
  slug: string;
  // English URL under /en/blog; posts without one are Indonesian-only
  enSlug?: string;
  // English-only post (guides for readers abroad): slug and enSlug are the same /en/blog URL and there is no Indonesian twin
  enOnly?: boolean;
  articleKey: string;
  // Card copy for the English listing when the English page uses a different article
  enArticleKey?: string;
  datePublished: string;
  dateModified: string;
  heroImage?: string;
  readTime: number;
};

export const blogPosts: BlogPost[] = [
  { slug: "/en/blog/marrying-in-indonesia-as-a-foreigner", enSlug: "/en/blog/marrying-in-indonesia-as-a-foreigner", enOnly: true, articleKey: "blogArticle.marryingInIndonesia", datePublished: "2026-12-24", dateModified: "2026-12-24", heroImage: "/images/blog/marrying-in-indonesia-hero.jpg", readTime: 9 },
  { slug: "/en/blog/marry-an-indonesian-from-pakistan", enSlug: "/en/blog/marry-an-indonesian-from-pakistan", enOnly: true, articleKey: "blogArticle.marryIndonesianPakistan", datePublished: "2026-12-24", dateModified: "2026-12-24", heroImage: "/images/blog/marry-indonesian-pakistan-hero.jpg", readTime: 9 },
  { slug: "/en/blog/marry-an-indonesian-from-saudi-arabia", enSlug: "/en/blog/marry-an-indonesian-from-saudi-arabia", enOnly: true, articleKey: "blogArticle.marryIndonesianSaudiArabia", datePublished: "2026-12-24", dateModified: "2026-12-24", heroImage: "/images/blog/marry-indonesian-saudi-arabia-hero.jpg", readTime: 9 },
  { slug: "/en/blog/marry-an-indonesian-from-the-uae", enSlug: "/en/blog/marry-an-indonesian-from-the-uae", enOnly: true, articleKey: "blogArticle.marryIndonesianUae", datePublished: "2026-12-24", dateModified: "2026-12-24", heroImage: "/images/blog/marry-indonesian-uae-hero.jpg", readTime: 9 },
  { slug: "/en/blog/marry-an-indonesian-from-turkey", enSlug: "/en/blog/marry-an-indonesian-from-turkey", enOnly: true, articleKey: "blogArticle.marryIndonesianTurkey", datePublished: "2026-12-24", dateModified: "2026-12-24", heroImage: "/images/blog/marry-indonesian-turkey-hero.jpg", readTime: 9 },
  { slug: "/en/blog/marry-an-indonesian-from-the-usa", enSlug: "/en/blog/marry-an-indonesian-from-the-usa", enOnly: true, articleKey: "blogArticle.marryIndonesianUsa", datePublished: "2026-12-24", dateModified: "2026-12-24", heroImage: "/images/blog/marry-indonesian-usa-hero.jpg", readTime: 10 },
  { slug: "/en/blog/marry-an-indonesian-from-india", enSlug: "/en/blog/marry-an-indonesian-from-india", enOnly: true, articleKey: "blogArticle.marryIndonesianIndia", datePublished: "2026-12-24", dateModified: "2026-12-24", heroImage: "/images/blog/marry-indonesian-india-hero.jpg", readTime: 9 },
  { slug: "/en/blog/marry-an-indonesian-from-australia", enSlug: "/en/blog/marry-an-indonesian-from-australia", enOnly: true, articleKey: "blogArticle.marryIndonesianAustralia", datePublished: "2026-12-24", dateModified: "2026-12-24", heroImage: "/images/blog/marry-indonesian-australia-hero.jpg", readTime: 9 },
  { slug: "/en/blog/marry-an-indonesian-from-the-maldives", enSlug: "/en/blog/marry-an-indonesian-from-the-maldives", enOnly: true, articleKey: "blogArticle.marryIndonesianMaldives", datePublished: "2026-12-24", dateModified: "2026-12-24", heroImage: "/images/blog/marry-indonesian-maldives-hero.jpg", readTime: 9 },
  { slug: "/en/blog/marry-an-indonesian-from-morocco", enSlug: "/en/blog/marry-an-indonesian-from-morocco", enOnly: true, articleKey: "blogArticle.marryIndonesianMorocco", datePublished: "2026-12-24", dateModified: "2026-12-24", heroImage: "/images/blog/marry-indonesian-morocco-hero.jpg", readTime: 9 },
  { slug: "/blog/menikah-lagi-setelah-cerai", enSlug: "/en/blog/remarrying-after-divorce", articleKey: "blogArticle.menikahLagiSetelahCerai", datePublished: "2026-11-23", dateModified: "2026-11-23", heroImage: "/images/blog/menikah-lagi-hero.png", readTime: 10 },
  { slug: "/blog/dating-app-vs-biro-jodoh", enSlug: "/en/blog/dating-apps-vs-matchmaking", articleKey: "blogArticle.datingAppVsBiroJodoh", datePublished: "2026-10-25", dateModified: "2026-10-25", heroImage: "/images/blog/default-article-hero.png", readTime: 12 },
  { slug: "/blog/cara-kerja-jodohmu", enSlug: "/en/blog/how-jodohmu-works", articleKey: "blogArticle.caraKerjaJodohmu", datePublished: "2026-10-25", dateModified: "2026-10-25", heroImage: "/images/blog/apa-itu-jodohmu-hero.png", readTime: 13 },
  { slug: "/blog/perkenalan-pertama-dan-keluarga", enSlug: "/en/blog/first-introductions-and-family", articleKey: "blogArticle.perkenalanPertamaDanKeluarga", datePublished: "2026-10-25", dateModified: "2026-10-25", heroImage: "/images/blog/joble-hero.png", readTime: 12 },
  { slug: "/blog/apakah-biro-jodoh-menjamin-jodoh", enSlug: "/en/blog/does-a-matchmaker-guarantee-a-match", articleKey: "blogArticle.apakahBiroJodohMenjaminJodoh", datePublished: "2026-10-25", dateModified: "2026-10-25", heroImage: "/images/blog/apa-itu-jodohmu-hero-v2.png", readTime: 11 },
  { slug: "/blog/tren-menikah-dengan-wna", enSlug: "/en/blog/indonesian-women-marrying-foreigners", articleKey: "blogArticle.trenMenikahDenganWna", datePublished: "2026-10-23", dateModified: "2026-10-23", heroImage: "/images/blog/international-marriage-indonesia-hero.png", readTime: 12 },
  { slug: "/blog/cara-mencari-pasangan-hidup", enSlug: "/en/blog/how-to-find-a-life-partner", enArticleKey: "blogArticle.howToFindALifePartner", articleKey: "blogArticle.caraMencariPasanganHidup", datePublished: "2026-10-20", dateModified: "2026-10-20", heroImage: "/images/blog/default-article-hero.png", readTime: 12 },
  { slug: "/blog/stigma-janda-di-indonesia", enSlug: "/en/blog/widow-and-divorcee-stigma-in-indonesia", articleKey: "blogArticle.stigmaJandaDiIndonesia", datePublished: "2026-10-18", dateModified: "2026-10-18", heroImage: "/images/blog/stigma-janda-hero.png", readTime: 18 },
  { slug: "/blog/keuangan-muslim-amanah-rezeki", enSlug: "/en/blog/muslim-finances-amanah-and-rizq", articleKey: "blogArticle.keuanganMuslimAmanahRezeki", datePublished: "2026-08-27", dateModified: "2026-08-27", heroImage: "/images/blog/muslim-finance-hero-v1.png", readTime: 18 },
  { slug: "/blog/international-marriage-facilitation", enSlug: "/en/blog/international-marriage-facilitation", articleKey: "blogArticle.internationalMarriageFacilitation", datePublished: "2026-08-18", dateModified: "2026-08-18", heroImage: "/images/blog/international-marriage-indonesia-hero.png", readTime: 8 },
  { slug: "/blog/registrasi-jodohmu", enSlug: "/en/blog/jodohmu-registration", articleKey: "blogArticle.registrasiJodohmu", datePublished: "2026-08-06", dateModified: "2026-08-06", heroImage: "/images/blog/registrasi-jodohmu-hero-v5.png", readTime: 5 },
  { slug: "/blog/apa-itu-jodohmu", enSlug: "/en/blog/what-is-jodohmu", articleKey: "blogArticle.apaItuJodohmu", datePublished: "2026-08-05", dateModified: "2026-08-05", heroImage: "/images/blog/apa-itu-jodohmu-hero-v4.png", readTime: 10 },
  { slug: "/blog/paket-diamond-jodohmu", enSlug: "/en/blog/jodohmu-diamond-package", articleKey: "blogArticle.paketDiamondJodohmu", datePublished: "2026-08-04", dateModified: "2026-08-04", heroImage: "/images/blog/diamond-joble-hero.png", readTime: 12 },
  { slug: "/blog/paket-ruby-jodohmu", enSlug: "/en/blog/jodohmu-ruby-package", articleKey: "blogArticle.paketRubyJodohmu", datePublished: "2026-08-04", dateModified: "2026-08-04", heroImage: "/images/blog/ruby-joble-hero-v2.png", readTime: 11 },
  {
    slug: "/blog/paket-pearl-jodohmu",
    enSlug: "/en/blog/jodohmu-pearl-package",
    articleKey: "blogArticle.paketPearlJodohmu",
    datePublished: "2026-08-04",
    dateModified: "2026-08-04",
    heroImage: "/images/blog/pearl-joble-hero.png",
    readTime: 12,
  },
  {
    slug: "/blog/joble-jodohmu-table",
    enSlug: "/en/blog/joble-jodohmu-table",
    articleKey: "blogArticle.jobleJodohmuTable",
    datePublished: "2026-08-01",
    dateModified: "2026-08-01",
    heroImage: "/images/blog/joble-hero.png",
    readTime: 8,
  },
];

// What each language's listing and "read next" may show
export const postsForLang = (lang: "id" | "en"): BlogPost[] => blogPosts.filter((post) => (lang === "en" ? post.enSlug : !post.enOnly));

export const getRelatedPosts = (currentSlug: string, count = 3, lang: "id" | "en" = "id"): BlogPost[] => {
  const pool = postsForLang(lang);
  const others = pool.filter((post) => post.slug !== currentSlug);
  const startIndex = pool.findIndex((post) => post.slug === currentSlug);
  const rotated = [
    ...others.slice(startIndex % others.length),
    ...others.slice(0, startIndex % others.length),
  ];
  return rotated.slice(0, count);
};
