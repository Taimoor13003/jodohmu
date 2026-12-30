import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-admin";
import { jakartaDay, phoneDigits } from "@/lib/calldesk";
import { authenticateTeam, canManageCandidate, hasPermission } from "@/lib/team-access";
import { FINANCE_EXPENSES } from "@/lib/finance";
import { AGENTS, AGENT_REFERRALS, DEFAULT_AGENT_RATE, commissionOf, firstNameOf } from "@/lib/agents";
import { clean, findAgent, personError, personFields, saveReferral, toAgent, toReferral } from "@/lib/agents-server";

export const dynamic = "force-dynamic";

// Same people as the Mitra section: admins, and workers given Mitra access
async function requireAgents(req: NextRequest) {
  const actor = await authenticateTeam(req.headers.get("authorization"));
  return actor && (await hasPermission(actor, "mitra")) ? actor : null;
}
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
const rateOf = (value: unknown) => (typeof value === "number" && value >= 0 && value <= 50 ? value : null);

/* GET /api/admin/agents: every agent and every person they suggested */
export async function GET(req: NextRequest) {
  const actor = await requireAgents(req);
  if (!actor) return fail("Forbidden", 403);
  try {
    const db = adminDb();
    const [agents, referrals] = await Promise.all([
      db.collection(AGENTS).orderBy("createdAt", "desc").limit(500).get(),
      db.collection(AGENT_REFERRALS).orderBy("createdAt", "desc").limit(1000).get(),
    ]);
    return NextResponse.json({
      isAdmin: actor.role === "admin",
      agents: agents.docs.map((d) => toAgent(d.id, d.data())),
      referrals: referrals.docs.map((d) => toReferral(d.id, d.data())),
    });
  } catch (err) {
    console.error("GET agents error", err);
    return fail("Error", 500);
  }
}

/* POST /api/admin/agents: { action: "create" | "edit" | "add_person" | "status" | "success" | "paid" | "link_profile", … }
   Rates, successes and payouts are money, so only admins can change those. */
export async function POST(req: NextRequest) {
  const actor = await requireAgents(req);
  if (!actor) return fail("Forbidden", 403);
  const isAdmin = actor.role === "admin";
  const db = adminDb();
  const now = new Date().toISOString();

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const fields = { name: clean(body.name, 80), phone: clean(body.phone, 30), city: clean(body.city, 80), notes: clean(body.notes, 1000) };

    if (body.action === "create") {
      if (!fields.name || phoneDigits(fields.phone).length < 9) return fail("Name and WhatsApp number are required.");
      const base = firstNameOf(fields.name).normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 20);
      const slug = base.length >= 2 && base !== "status" ? base : "agent";
      const agent = {
        ...fields, rate: (isAdmin ? rateOf(body.rate) : null) ?? DEFAULT_AGENT_RATE, active: true,
        statusToken: randomBytes(18).toString("base64url"), createdAt: now, createdBy: actor.name,
      };
      for (let n = 1; n <= 50; n++) {
        const id = n === 1 ? slug : `${slug}${n}`;
        try {
          // create() refuses an id that is taken, so two agents can never share a link
          await db.collection(AGENTS).doc(id).create(agent);
          return NextResponse.json({ success: true, id });
        } catch (err) {
          if ((err as { code?: number }).code !== 6) throw err;
        }
      }
      return fail("Could not make a link for that name.", 409);
    }

    if (body.action === "edit") {
      const agent = await findAgent(clean(body.id, 40));
      if (!agent) return fail("Agent not found.", 404);
      if (!fields.name || phoneDigits(fields.phone).length < 9) return fail("Name and WhatsApp number are required.");
      const rate = rateOf(body.rate);
      if (rate === null) return fail("The rate must be between 0 and 50 percent.");
      if (rate !== agent.rate && !isAdmin) return fail("Only admins can change a rate.", 403);
      await db.collection(AGENTS).doc(agent.id).update({ ...fields, rate, active: body.active !== false, updatedAt: now, updatedBy: actor.name });
      return NextResponse.json({ success: true });
    }

    if (body.action === "add_person") {
      const agent = await findAgent(clean(body.agentId, 40));
      if (!agent) return fail("Agent not found.", 404);
      const person = personFields(body);
      const problem = personError(person, true);
      if (problem) return fail(problem);
      const saved = await saveReferral(agent, person, "team", actor.name);
      if (!saved.created) return fail(saved.sameAgent ? "This person is already on this agent's list." : "Another agent suggested this person first.", 409);
      return NextResponse.json({ success: true });
    }

    const id = clean(body.id, 40);
    if (!/^[A-Za-z0-9]+$/.test(id)) return fail("Person not found.", 404);
    const ref = db.collection(AGENT_REFERRALS).doc(id);
    const expense = db.collection(FINANCE_EXPENSES).doc(`agent_${id}`);

    if (body.action === "link_profile") {
      const uid = clean(body.uid, 128);
      const snap = await ref.get();
      if (!snap.exists) return fail("Person not found.", 404);
      if (!uid) return fail("Pick a profile.");
      if (!(await hasPermission(actor, "matches")) && !(await canManageCandidate(actor, uid))) return fail("You don't manage that profile.", 403);
      const intake = db.collection("candidate_intake").doc(uid);
      const [profile, agent] = await Promise.all([intake.get(), findAgent(snap.data()!.agentId)]);
      if (!profile.exists) return fail("Profile not found.", 404);
      const taken = profile.data()!.referredByAgent as { referralId?: string } | undefined;
      if (taken?.referralId && taken.referralId !== id) return fail("That profile is already linked to another suggestion.", 409);
      const batch = db.batch();
      const old = snap.data()!.candidateUid as string | null;
      if (old && old !== uid) batch.update(db.collection("candidate_intake").doc(old), { referredByAgent: FieldValue.delete() });
      batch.update(intake, { referredByAgent: { agentId: snap.data()!.agentId, name: agent?.name ?? "", referralId: id } });
      batch.update(ref, { candidateUid: uid, candidateName: clean(profile.data()!.fullName ?? profile.data()!.name, 120) });
      await batch.commit();
      return NextResponse.json({ success: true });
    }

    if (!["status", "success", "paid"].includes(String(body.action))) return fail("Unknown action.");
    if (body.action !== "status" && !isAdmin) return fail("Only admins can change commissions.", 403);

    // Status and money move together, read and written in one step
    const problem = await db.runTransaction(async (tx): Promise<string | null> => {
      const snap = await tx.get(ref);
      if (!snap.exists) return "Person not found.";
      const current = toReferral(id, snap.data()!);
      const agentSnap = await tx.get(db.collection(AGENTS).doc(current.agentId));
      const agentName = clean(agentSnap.data()?.name, 80);
      if (current.paidAt) return "This commission has already been paid, so it can't be changed.";
      const history = (status: string) => ({ history: FieldValue.arrayUnion({ status, by: actor.name, at: now }) });
      const stamp = { updatedAt: FieldValue.serverTimestamp(), updatedBy: actor.name };

      if (body.action === "success") {
        const paid = typeof body.clientPaid === "number" && Number.isFinite(body.clientPaid) && body.clientPaid > 0 ? Math.round(body.clientPaid) : null;
        const clientName = clean(body.clientName, 120);
        if (!paid || !clientName) return "The client's name and the total they paid are required.";
        const commission = commissionOf(paid, current.rate);
        tx.update(ref, { status: "success", clientName, clientPaid: paid, commission, dueAt: now, ...history("success") });
        tx.set(expense, {
          key: `agent:${id}`, date: jakartaDay(), amount: commission, category: "commission", status: "owed", payee: agentName,
          role: "Agent", note: `${current.rate}% of Rp${paid.toLocaleString("id-ID")} paid by ${clientName}, for suggesting ${current.name}`,
          contactId: null, ...stamp,
        });
        return null;
      }
      if (body.action === "paid") {
        if (current.status !== "success") return "Mark the match as a success first.";
        tx.update(ref, { paidAt: now, ...history("paid") });
        tx.update(expense, { status: "paid", date: jakartaDay(), ...stamp });
        return null;
      }
      const status = clean(body.status, 20);
      if (!["received", "review", "introduced", "closed"].includes(status)) return "Unknown status.";
      if (current.status === "success") {
        if (!isAdmin) return "Only admins can undo a success.";
        // Undone before it was paid: nothing is owed any more
        tx.delete(expense);
      }
      tx.update(ref, { status, clientName: "", clientPaid: null, commission: null, dueAt: null, ...history(status) });
      return null;
    });
    return problem ? fail(problem) : NextResponse.json({ success: true });
  } catch (err) {
    console.error("POST agents error", err);
    return fail("Error", 500);
  }
}
