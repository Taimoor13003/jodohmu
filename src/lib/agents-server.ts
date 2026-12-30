import { FieldValue, type DocumentData } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-admin";
import { DEFAULT_TZ, jakartaDay, phoneDigits } from "@/lib/calldesk";
import { ACTIVITY, CONTACTS } from "@/lib/calldesk-server";
import { AGENTS, AGENT_REFERRALS, DEFAULT_AGENT_RATE, GENDERS, MARITAL, MIN_AGE, type Agent, type AgentReferral } from "@/lib/agents";

const str = (value: unknown) => (typeof value === "string" ? value : "");
export const clean = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const pick = (list: readonly { value: string }[], value: unknown) =>
  typeof value === "string" && list.some((item) => item.value === value) ? value : "";

export const toAgent = (id: string, d: DocumentData): Agent => ({
  id, name: str(d.name), phone: str(d.phone), city: str(d.city), notes: str(d.notes),
  rate: typeof d.rate === "number" ? d.rate : DEFAULT_AGENT_RATE,
  active: d.active !== false, statusToken: str(d.statusToken), createdAt: str(d.createdAt), createdBy: str(d.createdBy),
});

export const toReferral = (id: string, d: DocumentData): AgentReferral => ({
  id, agentId: str(d.agentId), name: str(d.name), phone: str(d.phone), gender: str(d.gender), age: d.age ?? null,
  city: str(d.city), religion: str(d.religion), maritalStatus: str(d.maritalStatus), note: str(d.note),
  via: d.via === "team" ? "team" : "link", consentAt: d.consentAt ?? null, alreadyKnown: d.alreadyKnown === true,
  alsoBy: Array.isArray(d.alsoBy) ? d.alsoBy : [], contactId: d.contactId ?? null,
  candidateUid: d.candidateUid ?? null, candidateName: str(d.candidateName), status: d.status ?? "received",
  rate: typeof d.rate === "number" ? d.rate : DEFAULT_AGENT_RATE, clientName: str(d.clientName),
  clientPaid: d.clientPaid ?? null, commission: d.commission ?? null, dueAt: d.dueAt ?? null, paidAt: d.paidAt ?? null,
  createdAt: str(d.createdAt),
});

const CODE = /^[a-z0-9-]{2,40}$/;
export async function findAgent(code: string): Promise<Agent | null> {
  if (!CODE.test(code)) return null;
  const snap = await adminDb().collection(AGENTS).doc(code).get();
  return snap.exists ? toAgent(snap.id, snap.data()!) : null;
}

export type PersonInput = ReturnType<typeof personFields>;
export function personFields(body: Record<string, unknown>) {
  const age = Math.round(Number(body.age));
  return {
    name: clean(body.name, 120), phone: clean(body.phone, 30), gender: pick(GENDERS, body.gender),
    age: age > 0 && age < 100 ? age : null, city: clean(body.city, 80), religion: clean(body.religion, 40),
    maritalStatus: pick(MARITAL, body.maritalStatus), note: clean(body.note, 1000),
  };
}
// `phoneOptional`: the team may add someone we can only reach through the agent
export function personError(p: PersonInput, phoneOptional = false): string | null {
  const digits = phoneDigits(p.phone);
  if (!p.name || !p.gender) return "Name and gender are required.";
  if (p.phone || !phoneOptional) if (digits.length < 9 || digits.length > 15) return "That phone number doesn't look right.";
  if (p.age !== null && p.age < MIN_AGE) return `They must be at least ${MIN_AGE}.`;
  return null;
}

/* Saves a suggested person under an agent. The record's id is their phone number, so the same person can only ever
   belong to the first agent who suggested them, even if two forms arrive at the same moment. They also become a
   Call Desk lead, unless we already have that number, in which case the existing lead gets a note instead.
   Someone without a number gets a random id and no lead: there is nobody to call, everything goes through the agent. */
export async function saveReferral(agent: Agent, person: PersonInput, via: "link" | "team", byName: string) {
  const db = adminDb();
  const digits = phoneDigits(person.phone);
  const base = (now: string) => ({
    ...person, agentId: agent.id, via, consentAt: via === "link" ? now : null, alreadyKnown: false, alsoBy: [],
    contactId: null as string | null, candidateUid: null, candidateName: "", status: "received", rate: agent.rate,
    clientName: "", clientPaid: null, commission: null, dueAt: null, paidAt: null, createdAt: now, createdBy: byName,
    history: [{ status: "received", by: byName, at: now }],
  });
  if (!digits) {
    const added = await db.collection(AGENT_REFERRALS).add(base(new Date().toISOString()));
    return { created: true, sameAgent: true, id: added.id };
  }
  const ref = db.collection(AGENT_REFERRALS).doc(digits);
  const contacts = db.collection(CONTACTS);
  const local = digits.startsWith("62") ? digits.slice(2) : null;
  const variants = Array.from(new Set([person.phone, digits, `+${digits}`, ...(local ? [`0${local}`, local] : [])]));

  return db.runTransaction(async (tx) => {
    const existing = await tx.get(ref);
    const now = new Date().toISOString();
    if (existing.exists) {
      const d = existing.data()!;
      // The same agent's link opened by someone the team typed in earlier: this is the consent we were missing
      if (d.agentId === agent.id) {
        if (via === "link" && !d.consentAt) tx.update(ref, { consentAt: now });
      } else tx.update(ref, { alsoBy: FieldValue.arrayUnion(agent.name) });
      return { created: false, sameAgent: d.agentId === agent.id, id: digits };
    }
    const [byId, byPhone] = await Promise.all([
      tx.get(contacts.doc(`wa_${digits}`)),
      tx.get(contacts.where("phone", "in", variants).limit(1)),
    ]);
    const known = byId.exists ? byId : byPhone.docs[0] ?? null;
    const contact = known?.ref ?? contacts.doc(`agent_${digits}`);
    const details = [`Suggested by agent ${agent.name}`, person.note].filter(Boolean).join("\n");
    const stamp = FieldValue.serverTimestamp();
    const profile = Object.fromEntries(Object.entries({
      gender: person.gender, age: person.age, religion: person.religion, maritalStatus: person.maritalStatus,
    }).filter(([, v]) => v));
    if (!known) {
      tx.set(contact, {
        name: person.name, phone: person.phone, email: "", link: "", source: "referral", origins: ["jodohmu"], city: person.city,
        bestTime: "", timezone: DEFAULT_TZ, details, candidateUid: null, status: "new",
        followUpDate: null, followUpTime: null, followUpNote: null, assignedTo: null, assignedName: null, profile,
        lastAction: "created", lastActivityAt: stamp, lastActivityBy: byName, createdAt: stamp, createdByName: byName,
      });
    }
    tx.set(db.collection(ACTIVITY).doc(), {
      byUid: "agent_link", byName, day: jakartaDay(), createdAt: stamp, contactId: contact.id,
      contactName: known ? str(known.data()?.name) : person.name, type: known ? "note" : "created", note: details,
      statusFrom: null, statusTo: known ? null : "new", followUpDate: null, followUpTime: null, followUpNote: null,
      assignedTo: null, assignedName: null,
    });
    tx.set(ref, { ...base(now), alreadyKnown: Boolean(known), contactId: contact.id });
    return { created: true, sameAgent: true, id: digits };
  });
}
