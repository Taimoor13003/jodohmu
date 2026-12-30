import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AgentSignup } from "@/components/agents/agent-signup";
import { firstNameOf } from "@/lib/agents";
import { findAgent } from "@/lib/agents-server";

export const dynamic = "force-dynamic";

const title = "Kenalan dengan Jodohmu";
const description = "Isi data singkat, lalu tim Jodohmu akan menghubungi kamu.";
export const metadata: Metadata = {
  title: { absolute: `${title} | Jodohmu` }, description,
  robots: { index: false, follow: false, nocache: true },
  openGraph: { type: "website", siteName: "Jodohmu", locale: "id_ID", title, description },
};

export default async function AgentSignupPage({ params }: { params: { code: string } }) {
  const agent = await findAgent(params.code);
  if (!agent?.active) notFound();
  return <AgentSignup code={agent.id} agentName={firstNameOf(agent.name)} />;
}
