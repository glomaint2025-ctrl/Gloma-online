/** Words and times shared by the dashboards: order status labels and tones, "3 h ago", and a greeting in Sri Lanka time. */
export const STATUS: Record<string, [string, "wait" | "go" | "ok" | "bad"]> = {
  draft: ["Draft", "wait"], pending_confirmation: ["To confirm", "wait"], confirmed: ["Confirmed", "go"], on_hold: ["On hold", "wait"], out_of_stock: ["Out of stock", "bad"],
  stock_reserved: ["Preparing", "go"], processing: ["Preparing", "go"], packed: ["Packed", "go"], ready_for_dispatch: ["Ready to send", "go"],
  dispatched: ["Sent", "go"], in_transit: ["On the way", "go"], out_for_delivery: ["Out for delivery", "go"], delivered: ["Delivered", "ok"], completed: ["Completed", "ok"],
  cancelled: ["Cancelled", "bad"], delivery_failed: ["Delivery failed", "bad"], return_requested: ["Return asked", "bad"], returning: ["Returning", "bad"], returned: ["Returned", "bad"], refunded: ["Refunded", "bad"],
};
export const ago = (d: Date) => {
  const m = Math.round((Date.now() - d.getTime()) / 6e4);
  if (m < 60) return m <= 1 ? "just now" : `${m} min ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h} h ago`;
  const days = Math.round(h / 24); return days === 1 ? "yesterday" : days < 7 ? `${days} days ago` : d.toLocaleDateString("en-LK", { day: "numeric", month: "short" });
};
export const greet = () => { const h = Number(new Date().toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Colombo" })); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };

