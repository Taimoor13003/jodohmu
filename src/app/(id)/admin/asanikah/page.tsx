"use client";

import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import AsanikahDesk from "@/components/admin/asanikah-desk";

// Asanikah (Pakistan page) rishta desk: admins, workers an admin has given "Manage social media",
// and "asanikah" accounts (Saqib), who only get the rishtas that need a follow-up (the API filters it)
export default function AsanikahPage() {
  const { role, permissions, loading } = useAuth();
  const { lang } = useLanguage();
  if (loading) return null;
  if (role !== "admin" && role !== "asanikah" && !(role === "worker" && permissions.includes("social"))) {
    return (
      <div className="mx-auto max-w-lg p-8 text-center text-sm text-slate-500">
        {lang === "id" ? "Minta admin memberi Anda akses Kelola media sosial." : "Ask an admin to give you Manage social media access."}
      </div>
    );
  }
  return <AsanikahDesk />;
}
