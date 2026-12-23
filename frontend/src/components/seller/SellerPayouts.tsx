"use client";

import { useActionState, useEffect, useState } from "react";
import type { ActionState } from "@/server/finance/actions";
import type { AccountBalances } from "@/server/finance/service";
import { Icon } from "@/components/ui/Icons";
import { rs } from "@/store/item";
import { ACCOUNT_MISMATCH, sameAccount } from "@/server/auth/validation";

type Bank = { bankName: string; branchName: string; accountName: string; accountNumber: string } | null;
type Withdrawal = { id: string; amountCents: number; status: string; bankReference: string | null; rejectionReason: string | null; createdAt: string; bankName: string; accountNumber: string };
type Entry = { id: string; kind: string; amountCents: number; note: string | null; createdAt: string };
type Action = (state: ActionState, fd: FormData) => Promise<ActionState>;

const MIN = 1000; // rupees; the server checks this again
const money = (cents: number) => rs(cents / 100);
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { timeZone: "Asia/Colombo", day: "numeric", month: "short", year: "numeric" });
const STATUS: Record<string, [string, string]> = { pending_review: ["Being checked", "wait"], reviewed: ["Checked, waiting for payment", "go"], paid: ["Paid", "ok"], rejected: ["Not approved", "bad"] };

/** The reseller's money: choose an amount to withdraw, the bank account it goes to, and what came in and went out. */
export default function SellerPayouts({ balances, bank, withdrawals, ledger, saveBankAction, requestWithdrawalAction }: {
  balances: AccountBalances; bank: Bank; withdrawals: Withdrawal[]; ledger: Entry[]; saveBankAction: Action; requestWithdrawalAction: Action;
}) {
  const [bankState, bankAction, bankBusy] = useActionState(saveBankAction, {});
  const [state, action, busy] = useActionState(requestWithdrawalAction, {});
  const all = Math.max(0, balances.availableCents / 100);
  const [amount, setAmount] = useState(String(all));
  const [editing, setEditing] = useState(false);
  // One key per request, so a double tap can't withdraw twice. A new one after each answer.
  const [key, setKey] = useState("");
  useEffect(() => setKey(`${Date.now()}-${Math.random().toString(36).slice(2)}`), [state]);
  useEffect(() => setAmount(String(all)), [all]);
  useEffect(() => { if (bankState.ok) setEditing(false); }, [bankState]);

  const [mismatch, setMismatch] = useState(false);
  const ready = !!bank?.accountNumber, enough = all >= MIN;
  const top = Math.max(MIN + 100, Math.floor(all / 100) * 100); // the slider's end means "all of it"
  const n = Number(amount), good = Number.isFinite(n) && n >= MIN && n <= all;
  const field = (name: keyof NonNullable<Bank>, label: string, placeholder?: string) => (
    <label>{label}<input name={name} defaultValue={bank?.[name] ?? ""} placeholder={placeholder} required inputMode={name === "accountNumber" ? "numeric" : undefined} autoComplete="off" /></label>
  );

  return (
    <div className="rh-pay">
      <section className="rh-wd" aria-labelledby="wd-h">
        <form action={action} className="rh-wd__form">
          <h1 id="wd-h">{enough ? "Withdraw to your bank" : "Ready to withdraw"}</h1>
          <p className="rh-num rh-wd__big">{enough ? rs(Number.isFinite(n) ? n : 0) : rs(all)}</p>
          <input type="hidden" name="idempotencyKey" value={key} />
          {enough ? (
            <>
              <input className="rh-range" type="range" min={MIN} max={top} step={100} value={Number.isFinite(n) ? Math.min(n, top) : MIN} onChange={(e) => setAmount(Number(e.target.value) >= top ? String(all) : e.target.value)} aria-label="Slide to choose an amount" />
              <div className="rh-wd__row">
                <label>Amount (Rs)<input name="amountLkr" type="number" inputMode="decimal" min={MIN} max={all} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required /></label>
                <button type="button" className="rh-btn rh-btn--line" onClick={() => setAmount(String(all))}>All {rs(all)}</button>
              </div>
            </>
          ) : <p>You can withdraw once you have Rs 1,000 or more. Money lands here after your orders are delivered and the courier pays Gloma Online.</p>}
          {state.error && <p className="rh-msg" role="alert">{state.error}</p>}
          {state.ok && <p className="rh-msg" role="status">Request sent. Gloma Online checks it, then pays your bank.</p>}
          {enough && <button type="submit" className="rh-btn rh-btn--ink" disabled={busy || !ready || !good}>{busy ? "Sending…" : ready ? "Withdraw this amount" : "Add your bank account first"}</button>}
        </form>

        <div className="rh-bank" id="bank">
          {ready && !editing ? (
            <>
              <div><p>Your bank account</p><h2>{bank!.bankName}</h2></div>
              <div><p className="rh-bank__no">•••• •••• {bank!.accountNumber.slice(-4)}</p><p>{bank!.accountName}, {bank!.branchName}</p></div>
              {bankState.ok && <p role="status">Bank account saved.</p>}
              <button type="button" className="rh-btn rh-btn--line rh-btn--sm" onClick={() => setEditing(true)}>Change account</button>
            </>
          ) : (
            <form action={bankAction} onChange={() => setMismatch(false)} onSubmit={(e) => {
              const d = new FormData(e.currentTarget), bad = !sameAccount(String(d.get("accountNumber")), String(d.get("accountNumberAgain")));
              setMismatch(bad); if (bad) e.preventDefault();
            }}>
              <h2>{ready ? "Change your bank account" : "Where should we send your money?"}</h2>
              {bank && !ready && <p>We can&apos;t read your saved account number. Please enter it again.</p>}
              {field("bankName", "Bank name", "e.g. Commercial Bank")}
              {field("branchName", "Branch", "e.g. Colombo 03")}
              {field("accountName", "Account holder name")}
              {field("accountNumber", "Account number")}
              <label>Account number again<input name="accountNumberAgain" defaultValue={bank?.accountNumber ?? ""} required inputMode="numeric" autoComplete="off" onPaste={(e) => e.preventDefault()} aria-invalid={mismatch} /></label>
              {(mismatch || bankState.error) && <p className="rh-msg" role="alert">{mismatch ? ACCOUNT_MISMATCH : bankState.error}</p>}
              <div className="rh-acts">
                <button type="submit" className="rh-btn rh-btn--gold" disabled={bankBusy}>{bankBusy ? "Saving…" : "Save bank account"}</button>
                {ready && <button type="button" className="rh-btn rh-btn--line" onClick={() => setEditing(false)}>Cancel</button>}
              </div>
            </form>
          )}
        </div>
      </section>

      <dl className="rh-tri">
        <div><dt>On the way to you<small>Delivered, waiting for the cash</small></dt><dd className="rh-num">{money(balances.pendingCents)}</dd></div>
        <div><dt>Requested<small>Waiting to be paid to your bank</small></dt><dd className="rh-num">{money(balances.withdrawalRequestedCents)}</dd></div>
        {balances.holdCents !== 0 && <div><dt>On hold<small>Kept back while a problem is checked</small></dt><dd className="rh-num">{money(balances.holdCents)}</dd></div>}
        <div><dt>Paid to your bank<small>Everything so far</small></dt><dd className="rh-num">{money(balances.withdrawnCents)}</dd></div>
      </dl>

      {withdrawals.length > 0 && (
        <section className="rh-card" aria-labelledby="wr-h">
          <header><h2 id="wr-h">Your withdrawals</h2></header>
          <ul className="rh-lines">
            {withdrawals.map((w) => {
              const [label, tone] = STATUS[w.status] ?? [w.status, "wait"];
              return <li key={w.id}><span><b>{w.bankName} ••{w.accountNumber.slice(-4)}</b><small><i className="rh-dot" data-tone={tone} />{label} · {day(w.createdAt)}{w.bankReference && ` · Ref ${w.bankReference}`}</small>{w.rejectionReason && <small>{w.rejectionReason}</small>}</span><b>{money(w.amountCents)}</b></li>;
            })}
          </ul>
        </section>
      )}

      <section className="rh-rcpt" aria-labelledby="io-h">
        <h2 id="io-h">Money in and out</h2>
        {ledger.length === 0 ? <div className="rh-none"><Icon id="receipt" size={26} /><p>Nothing yet. Each delivered order adds a line here once its cash is in.</p></div> : (
          <ul className="rh-lines">
            {ledger.map((l) => <li key={l.id}><span>{l.note ?? l.kind.replaceAll("_", " ")}<small>{day(l.createdAt)}</small></span><b className={l.amountCents > 0 ? "rh-earn" : undefined}>{l.amountCents > 0 ? "+ " : "− "}{money(Math.abs(l.amountCents))}</b></li>)}
          </ul>
        )}
      </section>
    </div>
  );
}
