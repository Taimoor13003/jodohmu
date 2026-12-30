// Referral agents: individuals who suggest singles to us and earn a share when a match succeeds.
// Not the same as Mitra, who earn for bringing a paying client. Safe for client and server.
import type { Bilingual } from "@/lib/calldesk";

export const AGENTS = "referral_agents";
export const AGENT_REFERRALS = "agent_referrals";

// Percent of what the client actually paid us. Each agent can have their own rate, and each person keeps the
// rate that applied on the day they were suggested, so changing it never touches what was already promised.
export const DEFAULT_AGENT_RATE = 10;
// The legal minimum age for marriage in Indonesia
export const MIN_AGE = 19;

export const REFERRAL_STATUSES = [
  { value: "received", label: { id: "Diterima", en: "Received" }, tone: "bg-slate-50 text-slate-600 border-slate-200" },
  { value: "review", label: { id: "Sedang ditinjau", en: "In review" }, tone: "bg-sky-50 text-sky-700 border-sky-200" },
  { value: "introduced", label: { id: "Sudah dikenalkan", en: "Introduced" }, tone: "bg-violet-50 text-violet-700 border-violet-200" },
  // The match worked and the client's final payment has arrived: this is when the commission is owed
  { value: "success", label: { id: "Berhasil", en: "Success" }, tone: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  { value: "closed", label: { id: "Tidak dilanjutkan", en: "Not going ahead" }, tone: "bg-slate-100 text-slate-400 border-slate-200" },
] as const satisfies readonly { value: string; label: Bilingual; tone: string }[];
export type ReferralStatus = (typeof REFERRAL_STATUSES)[number]["value"];

export const GENDERS = [
  { value: "female", label: { id: "Perempuan", en: "Woman" } },
  { value: "male", label: { id: "Laki-laki", en: "Man" } },
] as const;
export const MARITAL = [
  { value: "never_married", label: { id: "Belum pernah menikah", en: "Never married" } },
  { value: "divorced", label: { id: "Cerai", en: "Divorced" } },
  { value: "widowed", label: { id: "Cerai mati", en: "Widowed" } },
] as const;

export type Agent = {
  // Also the code in their link: jodohmu.com/a/<id>
  id: string;
  name: string;
  phone: string;
  city: string;
  notes: string;
  rate: number;
  active: boolean;
  statusToken: string;
  createdAt: string;
  createdBy: string;
};

export type AgentReferral = {
  id: string;
  agentId: string;
  name: string;
  phone: string;
  gender: string;
  age: number | null;
  city: string;
  religion: string;
  maritalStatus: string;
  note: string;
  // "link": they filled in the form themselves; "team": we typed them in for the agent
  via: "link" | "team";
  consentAt: string | null;
  // We already had this number in the Call Desk before the agent suggested them
  alreadyKnown: boolean;
  // Other agents who suggested the same number later; the first one keeps the credit
  alsoBy: string[];
  contactId: string | null;
  candidateUid: string | null;
  candidateName: string;
  status: ReferralStatus;
  rate: number;
  clientName: string;
  clientPaid: number | null;
  commission: number | null;
  dueAt: string | null;
  paidAt: string | null;
  createdAt: string;
};

// What an agent sees on their private page: never a client's name, a photo or a number
export type AgentStatusRow = {
  firstName: string; date: string; status: ReferralStatus; commission: number | null; paid: boolean;
};

export const commissionOf = (clientPaid: number, rate: number) => Math.round((clientPaid * rate) / 100);
export const firstNameOf = (name: string) => name.trim().split(/\s+/)[0] ?? "";
