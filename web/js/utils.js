function readJson(key) {
  try { return JSON.parse(bookmarkStorage.getItem(key) || "null"); } catch { return null; }
}
function writeJson(key, value) {
  try { bookmarkStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
}
function fetchJson(url, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  return fetch(url, { signal: ctrl.signal }).then((r) => {
    // An error page is not a result, even when its body happens to be JSON.
    if (r.ok === false) throw new Error("HTTP " + r.status);
    return r.json();
  }).finally(() => clearTimeout(timer));
}

// Re-encode local files at display resolution. No original filename or metadata is stored.
async function localImageCanvas(file, longestSide) {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) throw Error("请选择 PNG、JPEG 或 WebP 图片。");
  if (file.size > 20 * 1024 * 1024) throw Error("图片超过 20 MB，请选择较小的图片。");
  let image;
  try { image = await createImageBitmap(file); }
  catch { throw Error("无法读取图片，请换一张图片。"); }
  try {
    const ratio = Math.min(1, longestSide / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * ratio));
    canvas.height = Math.max(1, Math.round(image.height * ratio));
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally { image.close(); }
}
