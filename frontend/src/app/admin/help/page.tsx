import Link from "next/link";
import { requirePermission } from "@/server/auth/session";
import { actorOf } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { listHelp } from "@/server/support/service";
import { helpDoneAction } from "@/server/support/actions";
import { ActionForm } from "@/components/admin/ActionForm";
import { Empty, fmtDateTime, PageHead, Tabs } from "@/components/admin/ui";

export const metadata = { title: "Help messages" };

/** Questions from customers, resellers and suppliers. Each one is also emailed to the support inbox. */
export default async function HelpMessages({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const t = (await searchParams).tab;
  const tab = t === "done" || t === "all" ? t : "new";
  const auth = await requirePermission("orders.support", "/admin/help");
  const rows = await listHelp(await getDb(), actorOf(auth), tab);
  return (
    <>
      <PageHead kicker="Admin" title="Help messages" lead="Questions from customers, resellers and suppliers. Answer by phone or email, then mark the message as done." />
      <Tabs current={tab} items={[{ key: "new", label: "New", href: "/admin/help" }, { key: "done", label: "Done", href: "/admin/help?tab=done" }, { key: "all", label: "All", href: "/admin/help?tab=all" }]} />
      {rows.length === 0 ? <Empty>{tab === "new" ? "No new messages." : "No messages yet."}</Empty> : (
        <ul className="al-list">
          {rows.map(({ m, orderId, doneByName }) => (
            <li key={m.id} className={`al al--help al--${m.area}${m.doneAt ? "" : " al--new"}`}>
              <div className="al__head">
                <span className="al__kind">{m.area}</span>
                <span className="o-sub">{fmtDateTime(m.createdAt)}</span>
              </div>
              <p className="al__title">{m.subject}</p>
              <p className="al__facts"><b translate="no">{m.name}</b>{m.place && <span translate="no">{m.place}</span>}{m.phone && <span className="mono">{m.phone}</span>}{m.email && <span translate="no">{m.email}</span>}</p>
              <p className="al__facts o-sub">{m.subject !== m.topic && <span>{m.topic}</span>}{m.orderRef && <span><span>Order</span> <span className="mono">{m.orderRef}</span></span>}<span className="mono">{m.ref}</span></p>
              <p className="al__body" translate="no">{m.message}</p>
              <div className="o-acts">
                {m.phone && <a className="p-btn p-btn--sm" href={`tel:${m.phone.replace(/[^\d+]/g, "")}`}>Call</a>}
                {m.email && <a className="p-btn p-btn--sm" href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(`Re: ${m.subject} (${m.ref})`)}`}>Reply by email</a>}
                {orderId && <Link className="p-btn p-btn--line p-btn--sm" href={`/admin/orders/${orderId}`}>Open order</Link>}
                <ActionForm action={helpDoneAction} className="">
                  <input type="hidden" name="id" value={m.id} /><input type="hidden" name="done" value={m.doneAt ? "0" : "1"} />
                  <button className="p-btn p-btn--line p-btn--sm" type="submit">{m.doneAt ? "Put back in New" : "Mark as done"}</button>
                </ActionForm>
                {m.doneAt && <span className="o-sub"><span>Done</span> {`${fmtDateTime(m.doneAt)}${doneByName ? ` · ${doneByName}` : ""}`}</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
