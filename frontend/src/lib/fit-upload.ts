/**
 * The live host (Vercel) refuses any request over 4.5 MB before our code sees it, and the page then crashes. Phone photos are
 * often bigger, so they are made smaller in the browser first. The server still checks and re-saves every photo.
 */
const LIMIT = 4 * 1024 * 1024; // everything in one form together, with room for the rest of the request
const PHOTO = /^image\/(jpeg|png|webp)$/;
const STEPS = [[2400, 0.86], [2400, 0.76], [2000, 0.76], [1600, 0.74], [1300, 0.7]] as const; // longest side, quality

const encode = (c: HTMLCanvasElement, type: string, q: number) => new Promise<Blob | null>((done) => c.toBlob(done, type, q));

async function shrink(file: File, max: number, webp: boolean): Promise<File> {
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { return file; } // unreadable: the server says so
  let best: Blob | null = null;
  // WebP keeps a logo's see-through background. Browsers that can't write WebP give a PNG instead, so those get a JPG.
  let type = webp && file.type !== "image/jpeg" ? "image/webp" : "image/jpeg";
  for (const [edge, q] of STEPS) {
    const k = Math.min(1, edge / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const g = c.getContext("2d");
    if (!g) break;
    const draw = (white: boolean) => { if (white) { g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); } g.drawImage(bmp, 0, 0, c.width, c.height); };
    draw(type === "image/jpeg");
    let out = await encode(c, type, q);
    if (out && out.type !== type) { type = "image/jpeg"; draw(true); out = await encode(c, type, q); }
    if (out && (!best || out.size < best.size)) best = out;
    c.width = c.height = 0; // phones hold on to canvas memory otherwise
    if (best && best.size <= max) break;
  }
  bmp.close();
  if (!best || best.size >= file.size) return file;
  return new File([best], file.name.replace(/\.\w+$/, "") + (best.type === "image/webp" ? ".webp" : ".jpg"), { type: best.type });
}

/** Makes the photos in a form small enough to send. Returns what to tell the person if it still can't be sent, or null. */
export async function fitUpload(fd: FormData, form: HTMLFormElement): Promise<string | null> {
  const all = [...fd.entries()].filter((e): e is [string, File] => e[1] instanceof File);
  const total = () => all.reduce((n, [, f]) => n + f.size, 0);
  if (total() <= LIMIT) return null;
  let room = LIMIT - all.filter(([, f]) => !PHOTO.test(f.type)).reduce((n, [, f]) => n + f.size, 0);
  // Smallest first, so what small photos don't need goes to the big ones.
  const photos = all.filter(([, f]) => PHOTO.test(f.type)).sort((a, b) => a[1].size - b[1].size);
  for (const [i, entry] of photos.entries()) {
    const share = room / (photos.length - i);
    if (entry[1].size > share && share > 0) {
      const input = form.elements.namedItem(entry[0]);
      entry[1] = await shrink(entry[1], share, input instanceof HTMLInputElement && input.accept.includes("webp"));
    }
    room -= entry[1].size;
  }
  for (const name of new Set(all.map(([n]) => n))) fd.delete(name);
  for (const [name, f] of all) fd.append(name, f); // same order as chosen: the first photo is the cover
  return total() > LIMIT ? (all.length > 1 ? "These files are too big to send together. Send fewer at a time." : "This file is too big to send. Choose one under 4 MB.") : null;
}
