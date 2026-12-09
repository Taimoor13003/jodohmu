import type { NextRequest } from "next/server";
import { FieldValue, type DocumentData, type Timestamp } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebase-admin";
import {
  DEFAULT_TZ, EMPTY_AVAILABILITY, WEEKDAYS, cleanLink, isDay, isEmail, isTime, jakartaDay, leadOrigins,
  type Availability, type CallDeskActivity, type CallDeskContact, type ContactSource, type LeadOrigin, type LeadProfile, type TeamPermission,
} from "@/lib/calldesk";

export type CallDeskCaller = { uid: string; name: string; isAdmin: boolean; canSeeTeam: boolean; canPlan: boolean };

export const CONTACTS = "calldesk_contacts";
export const ACTIVITY = "calldesk_activity";
export const AVAILABILITY = "team_availability";
// Call transcripts live apart from activity so the desk stays quick to load; an activity links to one by id
export const TRANSCRIPTS = "calldesk_transcripts";

// Admins always have access; workers need the "calldesk" permission set on their user_roles doc
export async function requireCallDesk(req: NextRequest): Promise<CallDeskCaller | null> {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) return null;
  try {
    const decoded = await adminAuth().verifyIdToken(token);
    const data = (await adminDb().collection("user_roles").doc(decoded.uid).get()).data();
    const permissions: TeamPermission[] = Array.isArray(data?.permissions) ? data.permissions : [];
    const name = (data?.name as string | undefined) ?? decoded.name ?? decoded.email ?? "—";
    if (data?.role === "admin") return { uid: decoded.uid, name, isAdmin: true, canSeeTeam: true, canPlan: true };
    if (data?.role === "worker" && permissions.includes("calldesk")) {
      return {
        uid: decoded.uid, name, isAdmin: false,
        canSeeTeam: permissions.includes("calldesk_team"),
        canPlan: permissions.includes("team_schedule"),
      };
    }
    return null;
  } catch {
    return null;
  }
}

// Admins always; workers only when an admin has given them the "mitra" permission
export async function requireMitra(req: NextRequest): Promise<{ uid: string; name: string } | null> {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) return null;
  try {
    const decoded = await adminAuth().verifyIdToken(token);
    const data = (await adminDb().collection("user_roles").doc(decoded.uid).get()).data();
    const name = (data?.name as string | undefined) ?? decoded.name ?? decoded.email ?? "—";
    const permissions: string[] = Array.isArray(data?.permissions) ? data.permissions : [];
    if (data?.role === "admin" || (data?.role === "worker" && permissions.includes("mitra"))) return { uid: decoded.uid, name };
    return null;
  } catch {
    return null;
  }
}

const iso = (value: unknown) => (value as Timestamp | undefined)?.toDate?.()?.toISOString() ?? null;
const str = (value: unknown) => (typeof value === "string" ? value : "");

export const toContact = (id: string, data: DocumentData): CallDeskContact => ({
  id,
  name: str(data.name),
  phone: str(data.phone),
  email: str(data.email),
  link: str(data.link),
  city: str(data.city),
  source: data.source,
  origins: leadOrigins(data),
  status: data.status,
  bestTime: str(data.bestTime),
  timezone: str(data.timezone) || DEFAULT_TZ,
  details: str(data.details),
  candidateUid: data.candidateUid ?? null,
  followUpDate: data.followUpDate ?? null,
  followUpTime: data.followUpTime ?? null,
  followUpNote: data.followUpNote ?? null,
  assignedTo: data.assignedTo ?? null,
  assignedName: data.assignedName ?? null,
  lastAction: data.lastAction ?? null,
  lastActivityAt: iso(data.lastActivityAt),
  lastActivityBy: data.lastActivityBy ?? null,
  createdAt: iso(data.createdAt),
  createdByName: data.createdByName ?? null,
  quality: data.quality ?? null,
  lostReason: data.lostReason ?? null,
  lostNote: data.lostNote ?? null,
  paidPackage: data.paidPackage ?? null,
  paidAmount: typeof data.paidAmount === "number" ? data.paidAmount : null,
  paidDate: data.paidDate ?? null,
  paymentChannel: data.paymentChannel ?? null,
  paidOriginal: data.paidOriginal ?? null,
  adId: data.adId ?? null,
  profile: data.profile && typeof data.profile === "object" ? data.profile : {},
  hasChatArchive: data.hasChatArchive === true,
  stage: data.stage ?? null,
  waitingOn: data.waitingOn ?? null,
  excluded: data.excluded === true,
});

export const toActivity = (id: string, data: DocumentData): CallDeskActivity => ({
  id,
  contactId: str(data.contactId),
  contactName: str(data.contactName),
  type: data.type,
  note: str(data.note),
  statusFrom: data.statusFrom ?? null,
  statusTo: data.statusTo ?? null,
  followUpDate: data.followUpDate ?? null,
  followUpTime: data.followUpTime ?? null,
  followUpNote: data.followUpNote ?? null,
  assignedTo: data.assignedTo ?? null,
  assignedName: data.assignedName ?? null,
  byUid: str(data.byUid),
  byName: str(data.byName),
  day: str(data.day),
  createdAt: iso(data.createdAt),
  recordingUrl: data.recordingUrl ?? null,
  transcriptId: data.transcriptId ?? null,
});

// How to reach a lead, as typed on a lead form. None of it is required; what was typed has to be well-formed.
export function leadReach(body: Record<string, unknown>): { phone: string; email: string; link: string; error: string | null } {
  const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
  const phone = text(body.phone, 30);
  const email = text(body.email, 120).toLowerCase();
  const link = cleanLink(body.link);
  const error = email && !isEmail(email) ? "That email address doesn't look right."
    : text(body.link, 500) && !link ? "The link has to be a web address, like https://www.threads.com/…"
    : null;
  return { phone, email, link, error };
}

/* A lead added by hand, written together with its first timeline entry.
   Used by the Call Desk and by Subpages, so both make the same kind of contact. */
export async function createContact(
  input: {
    name: string; phone: string; email?: string; link?: string; source: ContactSource; origins: LeadOrigin[]; city: string; bestTime: string; timezone: string; note: string;
    followUp: { followUpDate: string | null; followUpTime: string | null; followUpNote: string | null };
    assignee: { assignedTo: string | null; assignedName: string | null };
    profile?: LeadProfile;
  },
  by: { uid: string; name: string },
) {
  const db = adminDb();
  const now = FieldValue.serverTimestamp();
  const ref = db.collection(CONTACTS).doc();
  const batch = db.batch();
  batch.set(ref, {
    name: input.name, phone: input.phone, email: input.email ?? "", link: input.link ?? "", source: input.source, origins: input.origins,
    city: input.city,
    bestTime: input.bestTime,
    timezone: input.timezone,
    details: input.note,
    candidateUid: null,
    status: "new",
    ...input.followUp,
    ...input.assignee,
    ...(input.profile && Object.keys(input.profile).length ? { profile: input.profile } : {}),
    lastAction: "created",
    lastActivityAt: now,
    lastActivityBy: by.name,
    createdAt: now,
    createdByUid: by.uid,
    createdByName: by.name,
  });
  batch.set(db.collection(ACTIVITY).doc(), {
    byUid: by.uid, byName: by.name, day: jakartaDay(), createdAt: now,
    ...input.followUp, ...input.assignee,
    contactId: ref.id, contactName: input.name, type: "created", note: input.note,
    statusFrom: null, statusTo: "new",
  });
  await batch.commit();
  return ref.id;
}

// The facts about a person as typed on a lead form (Call Desk or Subpages); null means "not known", which removes the fact
export function leadFacts(body: Record<string, unknown>): Record<string, string | number | null> {
  const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "") || null;
  const pick = (list: string[], value: unknown) => (typeof value === "string" && list.includes(value) ? value : null);
  const age = Math.round(Number(body.age));
  const gender = pick(["male", "female"], body.gender);
  return {
    gender,
    age: age > 15 && age < 100 ? age : null,
    maritalStatus: pick(["never_married", "separated", "divorced", "widowed", "married"], body.maritalStatus),
    religion: text(body.religion, 40),
    nationality: text(body.nationality, 60),
    occupation: text(body.occupation, 80),
    education: text(body.education, 60),
    ethnicity: text(body.ethnicity, 60),
    hijab: gender === "female" ? pick(["yes", "no"], body.hijab) : null,
  };
}

// Typed facts laid over a lead's stored ones, keeping whatever else is known about them; `changed` is for the timeline
export function mergeLeadFacts(stored: unknown, body: Record<string, unknown>): { profile: Record<string, unknown>; changed: string[] } {
  const current = (stored && typeof stored === "object" ? stored : {}) as Record<string, unknown>;
  const profile = { ...current };
  const changed: string[] = [];
  for (const [key, value] of Object.entries(leadFacts(body))) {
    const before = current[key] ?? null;
    if (String(before ?? "") === String(value ?? "")) continue;
    changed.push(`${key}: "${before ?? ""}" → "${value ?? ""}"`);
    if (value === null) delete profile[key];
    else profile[key] = value;
  }
  return { profile, changed };
}

// Keeps only well-formed hours (start before end) and valid days off
export function cleanAvailability(input: unknown): Availability {
  const raw = (input ?? {}) as { weekly?: Record<string, unknown>; daysOff?: unknown; dayOverrides?: unknown };
  const cleanHours = (value: unknown) => {
    const hours = value as { start?: unknown; end?: unknown } | null | undefined;
    return hours && isTime(hours.start) && isTime(hours.end) && hours.start < hours.end
      ? { start: hours.start, end: hours.end }
      : null;
  };
  const weekly = { ...EMPTY_AVAILABILITY.weekly };
  for (const day of WEEKDAYS) weekly[day] = cleanHours(raw.weekly?.[day]);
  const seen = new Set<string>();
  const dayOverrides = (Array.isArray(raw.dayOverrides) ? raw.dayOverrides : [])
    .filter((d): d is { date: string; hours?: unknown } => isDay((d as { date?: unknown })?.date))
    .filter((d) => !seen.has(d.date) && Boolean(seen.add(d.date)))
    .map((d) => ({ date: d.date, hours: cleanHours(d.hours) }))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-200);
  const daysOff = (Array.isArray(raw.daysOff) ? raw.daysOff : [])
    .filter((d): d is { date: string; note?: unknown } => isDay((d as { date?: unknown })?.date))
    .map((d) => ({ date: d.date, note: typeof d.note === "string" ? d.note.trim().slice(0, 120) : "" }))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-100);
  return { weekly, daysOff, dayOverrides };
}

type ImportSource = {
  collection: string;
  source: ContactSource;
  filter?: (data: DocumentData) => boolean;
  map: (data: DocumentData) => { name: string; phone: string; city: string; bestTime?: string; details: string; candidateUid?: string };
};

const joinDetails = (parts: [string, unknown][]) =>
  parts
    .filter(([, value]) => value !== null && value !== undefined && value !== "" && !(Array.isArray(value) && !value.length))
    .map(([label, value]) => `${label}: ${Array.isArray(value) ? value.join(", ") : value}`)
    .join("\n");

const IMPORTS: ImportSource[] = [
  {
    collection: "contact_form_entries",
    source: "contact_form",
    map: (d) => ({ name: str(d.name), phone: str(d.phone), city: str(d.city), details: joinDetails([["Gender", d.gender], ["Age", d.age], ["Email", d.email]]) }),
  },
  {
    collection: "chat_leads",
    source: "chatbot",
    map: (d) => ({ name: str(d.name), phone: str(d.phone), city: str(d.city), bestTime: str(d.preferredCallTime), details: joinDetails([["Interest", d.interest], ["Timeline", d.timeline]]) }),
  },
  {
    collection: "partner_applications",
    source: "partner",
    map: (d) => ({ name: str(d.name), phone: str(d.phone), city: str(d.city), details: joinDetails([["Partner type", d.partnerType], ["Wants to help with", d.roles], ["Organization", d.organization], ["Network", d.network]]) }),
  },
  {
    collection: "admin_notifications",
    source: "registration",
    filter: (d) => d.type === "discovery_call_pending",
    map: (d) => ({ name: str(d.name), phone: str(d.phone), city: str(d.city), candidateUid: str(d.uid), details: joinDetails([["Gender", d.gender], ["Age", d.age], ["Email", d.email]]) }),
  },
];

function callDeskLeadDoc(item: ImportSource, data: DocumentData) {
  const mapped = item.map(data);
  return {
    ...mapped,
    bestTime: mapped.bestTime ?? "",
    timezone: DEFAULT_TZ,
    candidateUid: mapped.candidateUid || null,
    source: item.source,
    status: "new",
    followUpDate: null,
    followUpTime: null,
    followUpNote: null,
    assignedTo: null,
    assignedName: null,
    lastAction: null,
    lastActivityAt: null,
    lastActivityBy: null,
    createdAt: data.createdAt ?? new Date(),
    createdByName: null,
  };
}

export type WebsiteLeadCollection = "contact_form_entries" | "chat_leads" | "partner_applications" | "admin_notifications";

/* Adds the Call Desk lead for a website form entry to the same batch that saves the entry, so the lead is in the
   Call Desk the moment the form is sent (Taimoor, Dec 9 2026). Before, the Call Desk re-read the newest 300 entries
   of every form on each load to copy new ones over, which used up the free Firestore quota. The lead id is derived
   from the entry id, the same as the old import used, so nothing is ever copied twice. */
export function addCallDeskLead(batch: FirebaseFirestore.WriteBatch, collection: WebsiteLeadCollection, entryId: string, data: DocumentData) {
  const item = IMPORTS.find((i) => i.collection === collection);
  if (!item || (item.filter && !item.filter(data))) return;
  batch.set(adminDb().collection(CONTACTS).doc(`${item.source}_${entryId}`), callDeskLeadDoc(item, data), { merge: true });
}

