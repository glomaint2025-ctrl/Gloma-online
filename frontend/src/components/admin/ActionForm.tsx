"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useRef, useState, useTransition } from "react";
import { useConfirm } from "@/components/ui/Confirm";
import { fitUpload } from "@/lib/fit-upload";
import type { FormState } from "@/server/auth/actions";

type Action = (state: FormState, fd: FormData) => Promise<FormState>;
const StateCtx = createContext<FormState>({});

/**
 * A form bound to a server action: shows the error or success message, marks invalid fields,
 * and disables the submit button while the action runs.
 * Submits through onSubmit rather than letting React run the form action, because React resets a form after
 * its action finishes, even when the action returned errors: the person would lose what they typed.
 * Without JavaScript the plain form action still works. `reset` clears the form only after a success.
 */
export function ActionForm({ action, children, className = "p-form", success, reset = false, confirmText, confirmYes, confirmTone, id }: {
  action: Action; children: React.ReactNode; className?: string; success?: string; reset?: boolean; id?: string;
  /** Asks first, e.g. "Cancel this order? Reserved stock goes back." `confirmYes` is the button that goes ahead; "bad" makes it red. */
  confirmText?: string; confirmYes?: string; confirmTone?: "bad";
}) {
  const [state, run, sending] = useActionState(action, {});
  const [preparing, prepare] = useTransition(); // big photos are made smaller before they are sent
  const [tooBig, setTooBig] = useState<string | null>(null);
  const pending = sending || preparing;
  const ref = useRef<HTMLFormElement>(null);
  const { ask, dialog } = useConfirm();
  useEffect(() => { if (state.done && reset) ref.current?.reset(); }, [state, reset]);
  return (
    <StateCtx.Provider value={state}>
      <form ref={ref} id={id} action={run} className={className} noValidate aria-busy={pending}
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
          const form = e.currentTarget;
          const go = () => {
            setTooBig(null);
            if (![...fd.values()].some((v) => v instanceof File && v.size > 0)) { startTransition(() => run(fd)); return; }
            prepare(async () => {
              const problem = await fitUpload(fd, form);
              if (problem) setTooBig(problem); else startTransition(() => run(fd));
            });
          };
          if (!confirmText) go(); else void ask({ text: confirmText, yes: confirmYes, tone: confirmTone }).then((yes) => { if (yes) go(); });
        }}>
        <fieldset disabled={pending} style={{ display: "contents" }}>{children}</fieldset>
        {(tooBig || state.error) && <p className="s-field__err" role="alert">{tooBig ?? state.error}</p>}
        {state.done && !tooBig && !state.error && (success || (state.code && state.code !== "saved")) && (
          <p className="s-ok" role="status">{state.code === "re_review" ? "Saved. Because customers would see these changes, the product goes back to review." : state.code && !["saved"].includes(state.code) ? state.code : success}</p>
        )}
      </form>
      {dialog}
    </StateCtx.Provider>
  );
}

export function useFormResult() { return useContext(StateCtx); }

export function FieldError({ name }: { name: string }) {
  const s = useContext(StateCtx);
  const msg = s.fields?.[name];
  return msg ? <span className="s-field__err" role="alert">{msg}</span> : null;
}

/** Shows anything else the action returned, such as CSV import errors. */
export function ResultList() {
  const s = useContext(StateCtx) as FormState & { importErrors?: { row: number; message: string }[]; summary?: string };
  if (s.summary) return <p className="s-ok" role="status">{s.summary}</p>;
  if (!s.importErrors?.length) return null;
  return (
    <div className="p-scroll" style={{ maxHeight: 360, overflowY: "auto" }}>
      <table className="p-table">
        <thead><tr><th>Row</th><th>Problem</th></tr></thead>
        <tbody>{s.importErrors.map((e, i) => <tr key={i}><td className="mono">{e.row || "—"}</td><td>{e.message}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
