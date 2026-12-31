"use client";

import { useEffect, useRef, useState } from "react";
import { Heart, Lock } from "lucide-react";
import type { Lang } from "@/lib/share-display";
import { T } from "./share-theme";

/* ── capture deterrence ──
   A web page cannot block OS screenshots. What it can do is hide content
   whenever the page isn't the active window, refuse to print, and cover the
   page the moment three fingers touch the screen: many Android phones
   (Xiaomi, Oppo, Vivo, Realme, Samsung) take a screenshot with a
   three-finger swipe, and the touches reach the page before the capture.
   Button screenshots (every iPhone, power + volume on Android) send the page
   nothing, so they can be neither caught nor counted. */

export type CaptureKind = "printscreen" | "shortcut" | "print" | "gesture";
export type GuardState = "open" | "inactive" | "capture";

/** long enough to read the privacy message */
const MESSAGE_MS = 3500;

/** Watches for capture attempts and tells the page what to cover itself with. */
export function useCaptureGuard(active: boolean, onAttempt: (kind: CaptureKind) => void): GuardState {
  const [inactive, setInactive] = useState(false);
  const [caught, setCaught] = useState(false);
  const report = useRef(onAttempt);
  report.current = onAttempt;

  useEffect(() => {
    if (!active) return;
    let timer: number | undefined;
    let lastSeen = 0;
    const attempt = (kind: CaptureKind) => {
      setCaught(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setCaught(false), MESSAGE_MS);
      // one swipe fires many touch events; log it once
      if (Date.now() - lastSeen > 3000) report.current(kind);
      lastSeen = Date.now();
    };
    const hide = () => setInactive(true);
    const show = () => setInactive(false);
    const onVisibility = () => setInactive(document.visibilityState === "hidden");
    const onTouch = (e: TouchEvent) => {
      if (e.touches.length >= 3) attempt("gesture");
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && key === "p") {
        e.preventDefault();
        attempt("print");
      } else if (e.metaKey && e.shiftKey && ["3", "4", "5", "6", "s"].includes(key)) {
        attempt("shortcut");
      }
    };
    // Windows only reports PrintScreen on key-up, after the capture was taken.
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "PrintScreen") attempt("printscreen");
    };

    window.addEventListener("blur", hide);
    window.addEventListener("focus", show);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("touchstart", onTouch, { passive: true, capture: true });
    window.addEventListener("touchmove", onTouch, { passive: true, capture: true });
    return () => {
      window.clearTimeout(timer);
      setInactive(false);
      setCaught(false);
      window.removeEventListener("blur", hide);
      window.removeEventListener("focus", show);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("touchstart", onTouch, { capture: true });
      window.removeEventListener("touchmove", onTouch, { capture: true });
    };
  }, [active]);

  return caught ? "capture" : inactive ? "inactive" : "open";
}

/** Covers the whole page, the enlarged photo included. */
export function CaptureShield({ state, lang, gender }: { state: GuardState; lang: Lang; gender?: unknown }) {
  const whose = gender === "female" ? "her" : gender === "male" ? "his" : "their";
  const id = lang === "id";
  const caught = state === "capture";
  return (
    <>
      {/* printing or "save as PDF" produces a blank page */}
      <style>{"@media print { html, body { display: none !important; } }"}</style>
      {state !== "open" && (
        <div
          role={caught ? "alert" : undefined}
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center px-10 text-center"
          style={{ background: caught ? T.paper : "rgba(255,255,255,0.7)", backdropFilter: "blur(24px)", WebkitBackdropFilter: "blur(24px)" }}
        >
          <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full" style={{ background: T.paperDeep }}>
            {caught ? <Heart className="h-5 w-5" style={{ color: T.rose }} /> : <Lock className="h-5 w-5" style={{ color: T.rose }} />}
          </span>
          <p className="text-[16px] font-bold" style={{ color: T.ink }}>
            {caught
              ? id ? "Terima kasih telah menjaga privasinya" : `Thank you for respecting ${whose} privacy`
              : id ? "Konten disembunyikan" : "Content hidden"}
          </p>
          <p className="mt-1 max-w-[280px] text-[13px] leading-relaxed" style={{ color: T.muted }}>
            {caught
              ? id
                ? "Profil ini dibagikan khusus untuk Anda. Mohon tidak mengambil tangkapan layar. Sebentar lagi tampil kembali."
                : "This profile was shared just with you, so please don't take screenshots. It will be back in a moment."
              : id
                ? "Profil ini rahasia dan hanya tampil saat halaman aktif."
                : "This profile is confidential and only shows while the page is active."}
          </p>
        </div>
      )}
    </>
  );
}
