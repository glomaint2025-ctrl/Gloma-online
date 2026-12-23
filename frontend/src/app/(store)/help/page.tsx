import type { Metadata } from "next";
import HelpForm from "@/components/account/HelpForm";
import { supportEmail } from "@/server/env";

export const metadata: Metadata = { title: "Get help", description: "Ask Gloma Online about an order, a delivery or a return. No account needed." };

export default async function CustomerHelp({ searchParams }: { searchParams: Promise<{ order?: string | string[] }> }) {
  const o = (await searchParams).order;
  const order = String((Array.isArray(o) ? o[0] : o) ?? "").slice(0, 40);
  return (
    <div className="s-wrap" style={{ paddingBlock: "clamp(2rem, 5vw, 3.5rem)" }}>
      <div className="d-top">
        <div>
          <h1>Get help</h1>
          <p>Ask us about an order, a delivery or a return. The Gloma Online team will call or message you.</p>
        </div>
      </div>
      <HelpForm area="customer" inbox={supportEmail()} order={order || undefined} />
    </div>
  );
}
