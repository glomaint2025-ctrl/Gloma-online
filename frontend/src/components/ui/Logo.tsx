/** Gloma Online lockup: the Gloma emblem mark + wordmark set in Poppins. */
export default function Logo({ tone = "dark" }: { tone?: "dark" | "light" }) {
  return (
    <span className={`logo logo--${tone}`}>
      <img src="/brand/mark.png" alt="Gloma Online" width={34} height={34} />
      <span className="logo__word">
        <b>Gloma</b> <span>Online</span>
      </span>
    </span>
  );
}
