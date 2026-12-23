import Link from "next/link";
import { ActionForm } from "@/components/admin/ActionForm";
import { groupAction } from "@/server/orders/actions";
import { GROUP_ACTION_LABEL, nextGroupAction, type GroupStatus } from "@/server/orders/machine";

const STEPS = ["Picking", "Packed", "Ready", "With courier"];
const DONE: Partial<Record<GroupStatus, number>> = { stock_reserved: 0, processing: 1, packed: 2, ready_for_dispatch: 3 };

/** How far a parcel has come, from picking to the courier. */
export function ParcelSteps({ status }: { status: string }) {
  const n = DONE[status as GroupStatus] ?? 4;
  return <ol className="rh-steps">{STEPS.map((s, i) => <li key={s} data-on={i < n || undefined}>{s}</li>)}</ol>;
}

/** The one button that moves a parcel on. A courier has to be booked before it can be handed over. */
export function ParcelStep({ id, status, booked, held }: { id: string; status: string; booked: boolean; held: boolean }) {
  const next = nextGroupAction(status as GroupStatus);
  if (!next || held) return null;
  if (next === "dispatch" && !booked) return <Link className="rh-btn rh-btn--gold" href={`/supplier/orders/${id}`}>Book courier</Link>;
  return (
    <ActionForm action={groupAction} className="rh-step">
      <input type="hidden" name="groupId" value={id} /><input type="hidden" name="step" value={next} />
      <button className="rh-btn rh-btn--gold" type="submit">{GROUP_ACTION_LABEL[next]}</button>
    </ActionForm>
  );
}
