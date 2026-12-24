import { requirePermission } from "@/server/auth/session";
import { actorOf } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { listPeople } from "@/server/admin/messages";
import { appUrl } from "@/server/env";
import MessagePeople from "@/components/admin/MessagePeople";
import { Empty, PageHead } from "@/components/admin/ui";

export const metadata = { title: "Message people" };

export default async function MessagePage() {
  const auth = await requirePermission("users.manage", "/admin/message");
  const people = await listPeople(await getDb(), actorOf(auth));
  return (
    <>
      <PageHead kicker="Admin" title="Message people" lead="Send the sign-in link or your own message to suppliers and resellers, by email or to their phone." />
      {people.length ? <MessagePeople people={people} site={appUrl()} /> : <Empty>No suppliers or resellers have signed up yet.</Empty>}
    </>
  );
}
