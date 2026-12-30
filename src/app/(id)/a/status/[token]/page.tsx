import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AgentStatus } from "@/components/agents/agent-status";
import { AGENTS, AGENT_REFERRALS, firstNameOf } from "@/lib/agents";
import { toAgent, toReferral } from "@/lib/agents-server";
import { adminDb } from "@/lib/firebase-admin";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { absolute: "Halaman agen | Jodohmu" }, description: "Halaman pribadi agen Jodohmu.",
  robots: { index: false, follow: false, nocache: true, noarchive: true }, referrer: "no-referrer",
};

export default async function AgentStatusPage({ params }: { params: { token: string } }) {
  if (!/^[A-Za-z0-9_-]{24}$/.test(params.token)) notFound();
  const db = adminDb();
  const found = await db.collection(AGENTS).where("statusToken", "==", params.token).limit(1).get();
  if (found.empty) notFound();
  const agent = toAgent(found.docs[0].id, found.docs[0].data());
  const people = await db.collection(AGENT_REFERRALS).where("agentId", "==", agent.id).get();
  // Only what an agent may see leaves the server
  const rows = people.docs.map((d) => toReferral(d.id, d.data()))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((r) => ({ firstName: firstNameOf(r.name), date: r.createdAt, status: r.status, commission: r.commission, paid: Boolean(r.paidAt) }));
  return <AgentStatus name={firstNameOf(agent.name)} rate={agent.rate} link={`https://www.jodohmu.com/a/${agent.id}`} rows={rows} />;
}
