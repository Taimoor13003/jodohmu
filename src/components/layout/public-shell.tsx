"use client";

import { usePathname } from "next/navigation";
import { Header } from "./header";
import { Footer } from "./footer";
import { WhatsAppFab } from "./whatsapp-fab";
import { WhatsAppNotice } from "./whatsapp-notice";

// While true, the site shows a banner announcing the new WhatsApp number.
// Set to false once people have had time to see it.
const SHOW_WHATSAPP_NOTICE = true;

const APP_PREFIXES = ["/dashboard", "/admin", "/profile/", "/s/", "/invite/", "/a/", "/presentations/foreign", "/presentations/indonesia", "/presentations/entrepreneurship"];

export function PublicShell({
  children,
  whatsappHref,
}: {
  children: React.ReactNode;
  whatsappHref: string;
}) {
  const pathname = usePathname();

  const isAppRoute = APP_PREFIXES.some((p) => pathname.startsWith(p));

  // App and the private presentation decks manage their own shell.
  if (isAppRoute) return <>{children}</>;

  // The shell must render during SSR too — header/footer carry the site-wide
  // internal links crawlers rely on. Auth-dependent UI inside Header handles
  // its own loading state instead of hiding the whole shell.
  return (
    <>
      {SHOW_WHATSAPP_NOTICE && <WhatsAppNotice />}
      <Header />
      <main id="main-content" role="main">
        {children}
      </main>
      <Footer />
      <WhatsAppFab href={whatsappHref} />
      {/* The lead chatbot is paused until the client-success handoff process is ready. */}
    </>
  );
}
