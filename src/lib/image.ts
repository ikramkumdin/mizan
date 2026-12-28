/** shrink a photo into a small JPEG data URL so it fits inside a Firestore document (kept well under 1 MB) */
export async function photoToDataUrl(file: Blob, max = 900): Promise<string> {
  const bmp = await createImageBitmap(file);
  for (const [m, q] of [[max, 0.8], [720, 0.75], [560, 0.7], [420, 0.65]] as const) {
    const k = Math.min(1, m / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const url = c.toDataURL("image/jpeg", q);
    if (url.length < 350_000) return url;
  }
  throw new Error("This photo is too large.");
}
