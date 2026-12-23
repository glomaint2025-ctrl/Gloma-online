/** Sends a copy of the product's photo flying to the cart button, then calls `then`. Calls it at once when there is nothing to show or less motion is asked for. */
export function flyToCart(from: Element | null | undefined, then: () => void) {
  const img = from?.querySelector("img");
  const cart = document.querySelector(".s-head .s-iconbtn");
  if (!img || !cart || matchMedia("(prefers-reduced-motion: reduce)").matches) return then();
  const a = img.getBoundingClientRect(), z = cart.getBoundingClientRect();
  const size = Math.min(a.width, a.height, 260);
  const copy = img.cloneNode() as HTMLImageElement;
  copy.className = "s-fly";
  copy.alt = "";
  copy.style.cssText = `left:${a.left + a.width / 2 - size / 2}px;top:${a.top + a.height / 2 - size / 2}px;width:${size}px;height:${size}px`;
  document.body.append(copy);
  const dx = z.left + z.width / 2 - (a.left + a.width / 2), dy = z.top + z.height / 2 - (a.top + a.height / 2);
  const end = () => { copy.remove(); then(); };
  copy.animate([
    { transform: "none" },
    { transform: `translate(${dx * 0.45}px, ${dy * 0.5 - 90}px) scale(.6) rotate(10deg)`, offset: 0.5 },
    { transform: `translate(${dx}px, ${dy}px) scale(.08) rotate(24deg)`, opacity: 0.6 },
  ], { duration: 750, easing: "cubic-bezier(.5, 0, .3, 1)" }).finished.then(end, end);
}
