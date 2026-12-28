"use client";

import { useRef, useState } from "react";
import { Mic, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { auth } from "@/lib/firebase";
import { AUDIO_ACCEPT, MAX_AUDIO_BYTES, MAX_AUDIO_CLIPS, type EnglishAudioClip } from "@/lib/english-audio";
import { AudioPlayer, audioLabel } from "@/components/share/audio-player";
import { authFetch, loadTeamAudio } from "./share-api";

const C = { border: "#E2E8F0", bg: "#F8FAFC", text: "#0F172A", body: "#64748B", muted: "#94A3B8" };

/** English recordings on the admin profile page: upload, listen, delete. */
export function EnglishAudioCard({ candidateId, clips, canEdit, lang, onChange }: {
  candidateId: string;
  clips: EnglishAudioClip[];
  canEdit: boolean;
  lang: "id" | "en";
  onChange: (clips: EnglishAudioClip[]) => void;
}) {
  const t = (id: string, en: string) => (lang === "id" ? id : en);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const upload = async (file: File) => {
    if (file.size > MAX_AUDIO_BYTES) {
      toast.error(t("File terlalu besar. Maksimal 4 MB.", "File is too large. Max 4 MB."));
      return;
    }
    setBusy(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`/api/admin/candidate/${candidateId}/audio`, {
        method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form,
      });
      const json = (await res.json().catch(() => ({}))) as { clips?: EnglishAudioClip[]; error?: string };
      if (!res.ok || !json.clips) throw new Error(json.error ?? t("Gagal mengunggah rekaman.", "Upload failed."));
      onChange(json.clips);
      toast.success(t("Rekaman ditambahkan.", "Recording added."));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (clipId: string) => {
    if (!confirm(t("Hapus rekaman ini? Rekaman juga hilang dari semua tautan yang sudah dikirim.", "Delete this recording? It also disappears from every link already sent."))) return;
    setBusy(true);
    try {
      const json = await authFetch<{ clips: EnglishAudioClip[] }>(`/api/admin/candidate/${candidateId}/audio/${clipId}`, { method: "DELETE" });
      onChange(json.clips);
      toast.success(t("Rekaman dihapus.", "Recording deleted."));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border bg-white p-5" style={{ borderColor: C.border }}>
      <div className="flex items-center gap-2.5">
        <Mic className="h-4 w-4 shrink-0" style={{ color: "#1B3A6B" }} />
        <h3 className="flex-1 text-[13px] font-extrabold" style={{ color: C.text }}>{t("Rekaman bahasa Inggris", "English audio")}</h3>
        {canEdit && clips.length < MAX_AUDIO_CLIPS && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={busy}
            className="flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11.5px] font-semibold disabled:opacity-50"
            style={{ color: C.body, borderColor: C.border }}
          >
            <Plus className="h-3 w-3" /> {busy ? t("Memproses…", "Working…") : t("Tambah rekaman", "Add recording")}
          </button>
        )}
        <input
          ref={input}
          type="file"
          accept={AUDIO_ACCEPT}
          className="hidden"
          onChange={e => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) upload(file);
          }}
        />
      </div>
      {clips.length > 0 ? (
        <div className="mt-4 flex flex-col gap-4">
          {clips.map((clip, i) => (
            <AudioPlayer
              key={clip.id}
              load={() => loadTeamAudio(candidateId, clip.id)}
              seconds={clip.seconds}
              label={audioLabel(i, clips.length, lang)}
              lang={lang}
            >
              {canEdit && (
                <button type="button" onClick={() => remove(clip.id)} disabled={busy} aria-label={t("Hapus rekaman", "Delete recording")} className="p-2 disabled:opacity-50" style={{ color: C.muted }}>
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </AudioPlayer>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-[12px]" style={{ color: C.muted }}>
          {t("Belum ada rekaman. Voice note WhatsApp bisa langsung diunggah.", "No recordings yet. WhatsApp voice notes can be uploaded as they are.")}
        </p>
      )}
    </div>
  );
}
