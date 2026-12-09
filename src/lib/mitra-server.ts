import { FieldValue, type DocumentData } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-admin";
import { jakartaDay } from "@/lib/calldesk";
import { MITRA_PROSPECTS, MITRA_TYPES } from "@/lib/mitra";

const str = (value: unknown) => (typeof value === "string" ? value : "");
const pick = (list: readonly { value: string }[], value: unknown) =>
  typeof value === "string" && list.some((item) => item.value === value) ? value : null;

/* Adds a website Mitra application to the Mitra prospect list, in the same batch that saves the application
   (Taimoor, Dec 9 2026: write it once at submit time instead of re-copying on every list load). The id comes from
   the application id ("web_<id>"), the same as the old copy used, so it is never added twice. */
export function addMitraProspect(batch: FirebaseFirestore.WriteBatch, applicationId: string, d: DocumentData) {
  const details = [
    Array.isArray(d.roles) && d.roles.length ? `Wants to help with: ${d.roles.join(", ")}` : "",
    d.network ? `Network: ${d.network}` : "",
  ].filter(Boolean).join("\n");
  batch.set(adminDb().collection(MITRA_PROSPECTS).doc(`web_${applicationId}`), {
    name: str(d.name), organization: str(d.organization), type: pick(MITRA_TYPES, d.partnerType) ?? "other",
    city: str(d.city), phone: str(d.phone), instagram: "", email: "", website: "",
    source: "website", stage: "interested", score: null, referrals: 0, notes: details,
    faith: "general", reason: "Applied through the Mitra form on the website", sourceDetail: "jodohmu.com/mitra",
    nextAction: "Call or WhatsApp them back — they asked to be contacted", bestTime: "",
    facilitator: "unknown", facilitatorRate: "", meetingsFacilitated: 0,
    // They asked to be contacted, so they are due straight away
    followUpDate: jakartaDay(), lastContactedAt: null,
    createdAt: d.createdAt ?? FieldValue.serverTimestamp(), createdBy: "Website", log: [],
  });
}
