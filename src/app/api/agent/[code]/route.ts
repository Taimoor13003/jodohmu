import { NextResponse } from "next/server";
import { findAgent, personError, personFields, saveReferral } from "@/lib/agents-server";
import { sendAdminEmail } from "@/lib/mailer";

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);

/* POST /api/agent/[code]: a single fills in their own details from an agent's link. The answer is the same whether
   or not we already know the number, so nobody can use the form to find out who is registered with us. */
export async function POST(request: Request, { params }: { params: { code: string } }) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    // Hidden field that only bots fill in
    if (body.website) return NextResponse.json({ success: true });
    const agent = await findAgent(params.code);
    if (!agent?.active) return NextResponse.json({ error: "This link is no longer active." }, { status: 404 });
    const person = personFields(body);
    const problem = personError(person) ?? (person.age === null ? "Age is required." : null);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
    if (body.agreed !== true) return NextResponse.json({ error: "Please agree before sending." }, { status: 400 });

    const saved = await saveReferral(agent, person, "link", `Agent link: ${agent.name}`);
    if (saved.created) {
      try {
        await sendAdminEmail(`New person from agent ${agent.name}`, `<p><strong>${escapeHtml(person.name)}</strong> (${person.age}, ${escapeHtml(person.city || "city not given")}) signed up through ${escapeHtml(agent.name)}'s link.</p><p>See Admin → Mitra → Agents.</p>`);
      } catch (mailError) {
        console.error("Agent referral email failed:", mailError);
      }
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Agent referral error:", error);
    return NextResponse.json({ error: "Unexpected error" }, { status: 500 });
  }
}
