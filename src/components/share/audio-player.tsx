"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { formatClock } from "@/lib/english-audio";
import type { Lang } from "@/lib/share-display";
import { BRAND_GRADIENT, T } from "./share-theme";

/** One recording: play/pause, a seek bar and the time. Has no download control. */
export function AudioPlayer({ src, load, seconds, label, lang, onPlay, children }: {
  /** Direct address, or `load` when the audio has to be fetched first (admin, which needs a token). */
  src?: string;
  load?: () => Promise<Blob>;
  seconds: number;
  label: string;
  lang: Lang;
  /** First play only. */
  onPlay?: () => void;
  children?: React.ReactNode;
}) {
  const root = useRef<HTMLDivElement | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const objectUrl = useRef<string | null>(null);
  const reported = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(seconds);

  useEffect(() => {
    const el = audio.current;
    const box = root.current;
    // The deck listens natively for drags and arrow keys, both of which decide on a profile. A React handler
    // would run too late to keep a seek from swiping the card.
    const stop = (e: Event) => e.stopPropagation();
    // Same rule as the rest of the page: nothing carries on once it isn't in view.
    const onHide = () => { if (document.visibilityState === "hidden") el?.pause(); };
    box?.addEventListener("pointerdown", stop);
    box?.addEventListener("keydown", stop);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      box?.removeEventListener("pointerdown", stop);
      box?.removeEventListener("keydown", stop);
      document.removeEventListener("visibilitychange", onHide);
      el?.pause();
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = null;
    };
  }, []);

  const toggle = async () => {
    const el = audio.current;
    if (!el) return;
    if (!el.paused) return el.pause();
    setFailed(false);
    setBusy(true);
    try {
      if (load && !objectUrl.current) {
        const blob = await load();
        if (!audio.current) return;
        objectUrl.current = URL.createObjectURL(blob);
        el.src = objectUrl.current;
      } else if (el.error) {
        el.load();
      }
      document.querySelectorAll("audio").forEach(other => { if (other !== el) other.pause(); });
      await el.play();
      if (!reported.current) {
        reported.current = true;
        onPlay?.();
      }
    } catch (err) {
      if ((err as { name?: string })?.name !== "AbortError") setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const total = length > 0 ? length : 0;

  return (
    <div ref={root} className="flex items-center gap-3">
      <audio
        ref={audio}
        src={src}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setTime(0); }}
        onTimeUpdate={e => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={e => { if (Number.isFinite(e.currentTarget.duration)) setLength(e.currentTarget.duration); }}
      />
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        aria-label={`${playing ? (lang === "id" ? "Jeda" : "Pause") : (lang === "id" ? "Putar" : "Play")}: ${label}`}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-transform active:scale-95 disabled:opacity-60"
        style={{ background: BRAND_GRADIENT }}
      >
        {playing ? <Pause className="h-4 w-4 fill-current text-white" /> : <Play className="ml-0.5 h-4 w-4 fill-current text-white" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <span className="truncate text-[13px] font-semibold" style={{ color: T.ink }}>{label}</span>
          <span translate="no" className="shrink-0 text-[11.5px] tabular-nums" style={{ color: T.muted }}>
            {/* One string, never two: browser translation replaces text nodes, and React crashes the page
                when it has to insert a new one beside a replaced one. */}
            {time > 0 ? `${formatClock(time)} / ${formatClock(total)}` : formatClock(total)}
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={total || 1}
          step={0.1}
          value={Math.min(time, total || 1)}
          onChange={e => {
            const next = Number(e.target.value);
            if (audio.current && audio.current.readyState > 0) {
              audio.current.currentTime = next;
              setTime(next);
            }
          }}
          aria-label={lang === "id" ? "Posisi rekaman" : "Position in recording"}
          className="mt-1 block h-4 w-full cursor-pointer"
          style={{ accentColor: T.rose }}
        />
        {failed && (
          <p className="text-[11.5px]" style={{ color: T.rose }}>
            {lang === "id" ? "Rekaman tidak bisa diputar. Muat ulang halaman lalu coba lagi." : "This recording can't be played. Reload the page and try again."}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}

export function audioLabel(index: number, total: number, lang: Lang): string {
  const base = lang === "id" ? "Rekaman bahasa Inggris" : "English recording";
  return total > 1 ? `${base} ${index + 1}` : base;
}

/** The recordings on a shared profile, with a plain statement of what they are. */
export function AudioBlock({ clips, lang, onPlay, load }: {
  clips: { id: string; seconds: number; src: string }[];
  lang: Lang;
  onPlay?: () => void;
  /** Admin preview only. */
  load?: (clipId: string) => Promise<Blob>;
}) {
  if (!clips.length) return null;
  return (
    <section className="rounded-2xl px-4 py-4" style={{ background: T.paperBlue }}>
      <h3 className="mb-3 text-[12px] font-extrabold uppercase" style={{ color: T.navy, letterSpacing: "0.12em" }}>
        {lang === "id" ? "Dengarkan bahasa Inggrisnya" : "Hear their English"}
      </h3>
      <div className="flex flex-col gap-3">
        {clips.map((clip, i) => (
          <AudioPlayer
            key={clip.id}
            src={load ? undefined : clip.src}
            load={load ? () => load(clip.id) : undefined}
            seconds={clip.seconds}
            label={audioLabel(i, clips.length, lang)}
            lang={lang}
            onPlay={onPlay}
          />
        ))}
      </div>
      <p className="mt-3 text-[11.5px] leading-relaxed" style={{ color: T.muted }}>
        {lang === "id"
          ? "Direkam sendiri oleh kandidat. Ini bukan tes bahasa Inggris resmi, jadi silakan dengarkan dan nilai sendiri."
          : "Recorded by the candidate. This is not a formal English test, so please listen and judge for yourself."}
      </p>
    </section>
  );
}
