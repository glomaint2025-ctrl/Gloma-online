export default function PortalLoading() {
  return (
    <div className="sk-wrap" aria-busy="true" aria-label="Loading page">
      <div style={{ display: "grid", gap: ".5rem" }}>
        <div className="sk-bar" style={{ width: 120, height: 14 }} />
        <div className="sk-bar" style={{ width: 280, height: 34 }} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(180px, 100%), 1fr))", gap: "1rem" }}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="sk-bar" style={{ height: 108, borderRadius: 18 }} />
        ))}
      </div>
      <div className="sk-bar" style={{ height: 260, borderRadius: 20 }} />
    </div>
  );
}
