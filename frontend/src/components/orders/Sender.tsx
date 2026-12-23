type SenderOf = { senderName: string | null; senderPhone: string | null; senderAddress: string | null };
const has = (o: SenderOf) => !!(o.senderName || o.senderPhone || o.senderAddress);

/** The sender the reseller gave for an order, as rows of a details list. Nothing when none was given. */
export function SenderRows({ o }: { o: SenderOf }) {
  if (!has(o)) return null;
  return <><dt>Sender</dt><dd>{[o.senderName, o.senderPhone, o.senderAddress].filter(Boolean).join(", ")}</dd></>;
}

/** The "From" part of a packing slip or waybill: the sender when one was given, then who packed it (where it goes back to). */
export function LabelFrom({ o, packedTitle, children }: { o: SenderOf; packedTitle: string; children: React.ReactNode }) {
  return (
    <div>
      {has(o) && <><b>From</b><p style={{ marginBottom: ".7rem" }}>{[o.senderName, o.senderAddress, o.senderPhone].filter(Boolean).map((x, i) => <span key={i} style={{ display: "block" }}>{x}</span>)}</p></>}
      <b>{has(o) ? packedTitle : "From"}</b>
      {children}
    </div>
  );
}
