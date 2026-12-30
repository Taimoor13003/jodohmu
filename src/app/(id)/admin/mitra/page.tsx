"use client";

import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { MitraDesk } from "@/components/admin/mitra/mitra-desk";
import { AgentsDesk } from "@/components/admin/mitra/agents-desk";
import { useL } from "@/components/admin/calldesk/shared";

// Potential and signed referral partners. Admins, and workers an admin has given Mitra access.
export default function MitraAdminPage() {
  const { role, permissions, loading } = useAuth();
  const l = useL();
  const [tab, setTab] = useState<"mitra" | "agents">("mitra");

  if (loading) return null;
  if (role !== "admin" && !(role === "worker" && permissions.includes("mitra"))) {
    return (
      <div className="mx-auto max-w-xl p-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h1 className="text-lg font-bold text-slate-900">No access</h1>
          <p className="mt-1 text-sm text-slate-500">Ask an admin to give you Mitra access.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <p className="text-xs font-bold uppercase tracking-wider text-[#C4294A]">Admin</p>
      <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">Mitra</h1>
      <p className="mt-1 text-sm text-slate-500">
        {tab === "mitra"
          ? l({ id: "Calon mitra yang perlu dihubungi, dan mitra yang sudah bergabung.", en: "Partners to contact, and partners who have joined." })
          : l({ id: "Orang yang mengajak calon ke kita, dan komisi mereka jika perjodohan berhasil.", en: "People who suggest singles to us, and their commission when a match succeeds." })}
      </p>
      <div className="mt-4 flex gap-1 border-b border-slate-200">
        {([["mitra", { id: "Mitra", en: "Mitra" }], ["agents", { id: "Agen", en: "Agents" }]] as const).map(([key, label]) => (
          <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-bold ${tab === key ? "border-[#C4294A] text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
            {l(label)}
          </button>
        ))}
      </div>
      <div className="mt-5">
        {tab === "mitra" ? <MitraDesk /> : <AgentsDesk />}
      </div>
    </div>
  );
}
