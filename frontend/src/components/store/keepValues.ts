import { startTransition, type FormEvent } from "react";

/**
 * Sends a form to its server action without React clearing the fields afterwards. With `<form action>` alone, a message such as
 * "that email is taken" also emptied the password, the district and the "I agree" tick, so people had to fill them in again.
 */
export const keepValues = (action: (fd: FormData) => void) => (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  const fd = new FormData(e.currentTarget);
  startTransition(() => action(fd));
};
