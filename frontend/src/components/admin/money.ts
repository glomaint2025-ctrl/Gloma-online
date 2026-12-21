/** "Rs 3,750" or "Rs 3,750.50": prices on portal screens (safe in client components). */
export const lkr = (cents: number) =>
  `${cents < 0 ? "−" : ""}Rs ${(Math.abs(cents) / 100).toLocaleString("en-LK", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
