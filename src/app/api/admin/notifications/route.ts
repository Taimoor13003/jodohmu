import { NextRequest, NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebase-admin";

async function requireAdmin(req: NextRequest) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) return null;
  const decoded = await adminAuth().verifyIdToken(token);
  const roleSnap = await adminDb().collection("user_roles").doc(decoded.uid).get();
  if (roleSnap.data()?.role !== "admin") return null;
  return decoded.uid;
}

export async function GET(req: NextRequest) {
  try {
    // QUOTA (Dec 10 2026): a tab still running the Dec 8 page polls the bell every 60 s around the clock and re-reads
    // the newest 50 each time (~73k reads a day, more than the whole free quota). Only the current page sends v=2;
    // anything older is refused before any Firestore read, and picks the bell up again once it is reloaded.
    if (req.nextUrl.searchParams.get("v") !== "2") return NextResponse.json({ error: "This page is out of date. Please reload it." }, { status: 409 });
    if (!(await requireAdmin(req))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    // Only the newest 50 (single-field index, no composite needed): reading the whole collection on every poll used up the quota.
    // QUOTA (Dec 10 2026): the bell polls every 2 minutes per open admin tab; with `since` it gets only newer ones
    // (1 read when there is nothing new instead of 50).
    const sinceMs = Date.parse(req.nextUrl.searchParams.get("since") ?? "");
    let query = adminDb().collection("admin_notifications").orderBy("createdAt", "desc");
    if (Number.isFinite(sinceMs)) query = query.where("createdAt", ">", Timestamp.fromMillis(sinceMs));
    const snap = await query.limit(50).get();
    const notifications = snap.docs
      .map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          type: data.type as string,
          uid: data.uid as string,
          name: data.name ?? "—",
          phone: data.phone ?? null,
          waLink: data.waLink ?? null,
          gender: data.gender ?? null,
          age: data.age ?? null,
          city: data.city ?? null,
          email: data.email ?? null,
          likerName: data.likerName ?? null,
          likerEmail: data.likerEmail ?? null,
          likerUid: data.likerUid ?? null,
          likerIsCandidate: !!data.likerIsCandidate,
          source: data.source ?? null,
          message: data.message ?? null,
          read: !!data.read,
          createdAt: data.createdAt?.toDate?.()?.toISOString() ?? null,
        };
      })
      .sort((a, b) => {
        if (!a.createdAt && !b.createdAt) return 0;
        if (!a.createdAt) return 1;
        if (!b.createdAt) return -1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      })
      .slice(0, 50);

    const unreadCount = notifications.filter(n => !n.read).length;
    return NextResponse.json({ notifications, unreadCount });
  } catch (error) {
    console.error("GET admin notifications error", error);
    return NextResponse.json({ error: "Error" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    if (!(await requireAdmin(req))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const body = await req.json() as { id?: string; markAllRead?: boolean };

    if (body.markAllRead) {
      const snap = await adminDb().collection("admin_notifications").where("read", "==", false).get();
      await Promise.all(snap.docs.map(doc => doc.ref.update({ read: true })));
      return NextResponse.json({ success: true });
    }

    if (!body.id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
    await adminDb().collection("admin_notifications").doc(body.id).update({ read: true });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("PATCH admin notifications error", error);
    return NextResponse.json({ error: "Error" }, { status: 500 });
  }
}
