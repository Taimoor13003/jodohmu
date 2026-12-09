import { NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebase-admin";

/* Firestore's daily free quota running out used to come back as "Forbidden", which looked like a missing
   permission (Dec 9: Alfi's Subpages). It now says what it is. The quota resets at midnight Pacific = 15:00 WIB. */
export class DbLimitError extends Error {
  constructor() { super("The database hit today's usage limit. It resets at 15:00 WIB. Your access is fine."); }
}
const isDbLimit = (e: unknown) => (e as { code?: unknown })?.code === 8 || /RESOURCE_EXHAUSTED|Quota exceeded/i.test(String(e));

// The reply for a request that didn't get past the access check: 503 with the reason when it was the quota, else 403
export function denied(e?: unknown) {
  if (e instanceof DbLimitError) return NextResponse.json({ error: e.message }, { status: 503 });
  if (e) throw e;
  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

/* Who may speak for Jodohmu on its public accounts: admins, and workers an admin has given
   the "social" permission (Manage social media). */

export type SocialActor = { uid: string; name: string };

export function hasSocialAccess(roleDoc: FirebaseFirestore.DocumentData | undefined) {
  const permissions: string[] = Array.isArray(roleDoc?.permissions) ? roleDoc!.permissions : [];
  return roleDoc?.role === "admin" || (roleDoc?.role === "worker" && permissions.includes("social"));
}

export async function requireSocial(authHeader: string | null): Promise<SocialActor | null> {
  if (!authHeader?.startsWith("Bearer ")) return null;
  try {
    const decoded = await adminAuth().verifyIdToken(authHeader.replace("Bearer ", ""));
    const data = (await adminDb().collection("user_roles").doc(decoded.uid).get()).data();
    if (!hasSocialAccess(data)) return null;
    return { uid: decoded.uid, name: (data?.name as string | undefined) ?? decoded.name ?? decoded.email ?? decoded.uid };
  } catch (e) {
    if (isDbLimit(e)) throw new DbLimitError();
    return null;
  }
}

/* The Asanikah (Pakistan page) rishta desk. Admins, social workers and an account with role "asanikah" (e.g. Saqib)
   see all of it and can record updates (the desk has no delete or edit); for "asanikah" numbers/emails are masked,
   and it opens nothing else in the admin. */
export type AsanikahActor = SocialActor & { scope: "all" | "rishta" };

export async function requireAsanikahDesk(authHeader: string | null): Promise<AsanikahActor | null> {
  if (!authHeader?.startsWith("Bearer ")) return null;
  try {
    const decoded = await adminAuth().verifyIdToken(authHeader.replace("Bearer ", ""));
    const data = (await adminDb().collection("user_roles").doc(decoded.uid).get()).data();
    const name = (data?.name as string | undefined) ?? decoded.name ?? decoded.email ?? decoded.uid;
    if (hasSocialAccess(data)) return { uid: decoded.uid, name, scope: "all" };
    if (data?.role === "asanikah") return { uid: decoded.uid, name, scope: "rishta" };
    return null;
  } catch (e) {
    if (isDbLimit(e)) throw new DbLimitError();
    return null;
  }
}
