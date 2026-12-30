/// <reference lib="webworker" />
// Cuts the item out of the 360 frames. Everything runs on this computer.
// 1. A segmentation model separates the item, still joined to the turntable, from the room.
// 2. The turntable stays put while the item turns. Comparing all frames shows which
//    pixels never change, and those teach the last step what the turntable looks like.
import * as ort from "onnxruntime-web/webgpu";

export type Request = { frames: Blob[]; base: string };
export type Reply = { progress: string } | { frames: Blob[]; uneven: boolean } | { error: string };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
let cv: Any;

const SIDE = 1024; // what the model takes
const WORK = 600; // size the turntable is worked out at
const OUT = 1000; // size of the finished frames
const say = (reply: Reply) => self.postMessage(reply);
type Box = { x: number; y: number; w: number; h: number };

function surface(w: number, h: number) {
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  return { canvas, ctx };
}

// OpenCV is one large ready-made script, so it is loaded as it is instead of bundled.
async function loadOpenCv(base: string) {
  const response = await fetch(`${base}/cutout/lib/opencv.js`);
  if (!response.ok) throw new Error("โหลดเครื่องมือไม่สำเร็จ ลองอีกครั้ง");
  const holder: { exports: Any } = { exports: {} };
  new Function("module", "exports", await response.text())(holder, holder.exports);
  const loaded = typeof holder.exports === "function" ? holder.exports() : holder.exports;
  if (loaded.Mat) return loaded;
  if (typeof loaded.then === "function") return await loaded;
  return new Promise((resolve) => (loaded.onRuntimeInitialized = () => resolve(loaded)));
}

async function loadModel(base: string) {
  ort.env.wasm.wasmPaths = `${base}/cutout/lib/`;
  const url = `${base}/cutout/isnet-general.onnx`;
  if ("gpu" in navigator) {
    try {
      return await ort.InferenceSession.create(url, { executionProviders: ["webgpu"] });
    } catch {
      // No usable graphics chip: the processor does it, only slower.
    }
  }
  return ort.InferenceSession.create(url, { executionProviders: ["wasm"] });
}

// How much each pixel belongs to the foreground, 0 to 1, at w by h.
async function foreground(model: ort.InferenceSession, image: ImageBitmap, box: Box, w: number, h: number) {
  const { ctx } = surface(SIDE, SIDE);
  ctx.drawImage(image, box.x, box.y, box.w, box.h, 0, 0, SIDE, SIDE);
  const { data } = ctx.getImageData(0, 0, SIDE, SIDE);
  const n = SIDE * SIDE;
  const input = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) input[c * n + i] = data[i * 4 + c] / 255 - 0.5;
  }
  const result = await model.run({
    [model.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, SIDE, SIDE]),
  });
  const raw = (await result[model.outputNames[0]].getData()) as Float32Array;
  let min = Infinity;
  let max = -Infinity;
  for (const v of raw) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const big = new cv.Mat(SIDE, SIDE, cv.CV_32F);
  const scale = 1 / (max - min || 1);
  for (let i = 0; i < n; i++) big.data32F[i] = (raw[i] - min) * scale;
  const small = new cv.Mat();
  cv.resize(big, small, new cv.Size(w, h), 0, 0, cv.INTER_AREA);
  const out = new Float32Array(small.data32F);
  big.delete();
  small.delete();
  return out;
}

type Mask = Uint8Array;

function fromMask(mask: Mask, w: number, h: number) {
  const mat = new cv.Mat(h, w, cv.CV_8U);
  mat.data.set(mask);
  return mat;
}

function morph(mask: Mask, w: number, h: number, op: number, kw: number, kh = kw, round = false): Mask {
  // Padding, so that closing works next to the edge of the picture as well.
  const p = Math.max(kw, kh);
  const mat = fromMask(mask, w, h);
  const pad = new cv.Mat();
  cv.copyMakeBorder(mat, pad, p, p, p, p, cv.BORDER_CONSTANT, new cv.Scalar(0));
  const kernel = cv.getStructuringElement(round ? cv.MORPH_ELLIPSE : cv.MORPH_RECT, new cv.Size(kw, kh));
  cv.morphologyEx(pad, pad, op, kernel);
  const view = pad.roi(new cv.Rect(p, p, w, h));
  const out = new cv.Mat();
  view.copyTo(out);
  const result = new Uint8Array(out.data);
  [mat, pad, kernel, view, out].forEach((m) => m.delete());
  return result;
}

// Labels connected areas; stats rows are x, y, width, height, area.
function areas(mask: Mask, w: number, h: number) {
  const mat = fromMask(mask, w, h);
  const labels = new cv.Mat();
  const stats = new cv.Mat();
  const centers = new cv.Mat();
  const count = cv.connectedComponentsWithStats(mat, labels, stats, centers);
  const result = {
    count: count as number,
    labels: new Int32Array(labels.data32S),
    stats: new Int32Array(stats.data32S),
  };
  [mat, labels, stats, centers].forEach((m) => m.delete());
  return result;
}

function largest(mask: Mask, w: number, h: number): Mask {
  const { count, labels, stats } = areas(mask, w, h);
  let best = 0;
  for (let k = 1; k < count; k++) if (!best || stats[k * 5 + 4] > stats[best * 5 + 4]) best = k;
  return best ? Uint8Array.from(labels, (l) => (l === best ? 1 : 0)) : mask;
}

const sum = (mask: Mask) => mask.reduce((a, b) => a + b, 0);

// Blurred copy with the shadows opened up, as three bytes a pixel.
function soften(rgba: Uint8ClampedArray, w: number, h: number) {
  const mat = new cv.Mat(h, w, cv.CV_8UC3);
  for (let i = 0; i < w * h; i++) {
    for (let c = 0; c < 3; c++) mat.data[i * 3 + c] = Math.sqrt(rgba[i * 4 + c] / 255) * 255;
  }
  cv.GaussianBlur(mat, mat, new cv.Size(5, 5), 0);
  const out = new Uint8Array(mat.data);
  mat.delete();
  return out;
}

function differ(a: Uint8Array, i: number, b: Uint8Array, j: number) {
  return Math.max(Math.abs(a[i] - b[j]), Math.abs(a[i + 1] - b[j + 1]), Math.abs(a[i + 2] - b[j + 2]));
}

function removeTurntable(pictures: Uint8Array[], fronts: Float32Array[], w: number, h: number): Mask[] {
  const N = pictures.length;
  const size = w * h;
  const plain = () => fronts.map((f) => largest(Uint8Array.from(f, (v) => (v > 0.5 ? 1 : 0)), w, h));

  // The look most frames agree on, for every pixel, and how many agree.
  const plate = new Uint8Array(size * 3);
  const agree = new Float32Array(size);
  const often = new Float32Array(size);
  for (let p = 0; p < size; p++) {
    let best = 0;
    let bestCount = 0;
    for (let i = 0; i < N; i++) {
      if (fronts[i][p] > 0.5) often[p] += 1 / N;
      let count = 0;
      for (let j = 0; j < N; j++) if (differ(pictures[i], p * 3, pictures[j], p * 3) < 11) count++;
      if (count > bestCount) {
        bestCount = count;
        best = i;
      }
    }
    agree[p] = bestCount / N;
    for (let c = 0; c < 3; c++) plate[p * 3 + c] = pictures[best][p * 3 + c];
  }

  let top = h;
  let bottom = 0;
  for (let p = 0; p < size; p++) {
    if (often[p] <= 0.5) continue;
    const y = Math.floor(p / w);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }

  // Core of the turntable: never changes, counts as foreground, reaches the bottom.
  const still = morph(Uint8Array.from(agree, (v, p) => (v > 0.55 && often[p] > 0.55 ? 1 : 0)), w, h, cv.MORPH_OPEN, 3);
  const parts = areas(still, w, h);
  const wanted = new Set<number>();
  for (let p = Math.floor(bottom - 0.08 * (bottom - top)) * w; p < size; p++) {
    if (parts.labels[p]) wanted.add(parts.labels[p]);
  }
  const core = Uint8Array.from(parts.labels, (l) => (wanted.has(l) ? 1 : 0));
  if (sum(core) < size * 0.004) return plain();

  let [cx0, cx1, cy0, cy1] = [w, 0, h, 0];
  const columnTop = new Int32Array(w).fill(h);
  for (let p = 0; p < size; p++) {
    if (!core[p]) continue;
    const x = p % w;
    const y = (p - x) / w;
    [cx0, cx1, cy0, cy1] = [Math.min(cx0, x), Math.max(cx1, x), Math.min(cy0, y), Math.max(cy1, y)];
    columnTop[x] = Math.min(columnTop[x], y);
  }
  const cw = cx1 - cx0;
  const ch = cy1 - cy0;
  // Everything the turntable could cover, including its top, which the item mostly hides.
  const near = new Uint8Array(size);
  const deep = new Uint8Array(size);
  for (let p = 0; p < size; p++) {
    const x = p % w;
    const y = (p - x) / w;
    near[p] = +(y >= cy0 - 0.22 * cw && y < cy1 + 0.15 * ch && x >= cx0 - 0.03 * cw && x < cx1 + 0.03 * cw);
    deep[p] = +(core[p] && y > columnTop[x] + 0.12 * ch);
  }

  const matches = pictures.map((pic) => {
    const m = new Uint8Array(size);
    for (let p = 0; p < size; p++) m[p] = +(differ(pic, p * 3, plate, p * 3) < 14);
    return m;
  });
  const solid = matches.map((m) => {
    const seen = Uint8Array.from(m, (v, p) => (v && agree[p] > 0.3 ? 1 : 0));
    return morph(morph(seen, w, h, cv.MORPH_CLOSE, 3), w, h, cv.MORPH_ERODE, 7);
  });

  // Colours of the item and of the turntable, learned from all frames together.
  const half = 20000;
  const pick = (ok: (i: number, p: number) => boolean, out: Uint8Array, from: number) => {
    let filled = 0;
    let seed = 1;
    for (let tries = 0; filled < half && tries < half * 400; tries++) {
      seed = (seed * 48271) % 2147483647;
      const i = seed % N;
      seed = (seed * 48271) % 2147483647;
      const p = seed % size;
      if (!ok(i, p)) continue;
      for (let c = 0; c < 3; c++) out[(from + filled) * 3 + c] = pictures[i][p * 3 + c];
      filled++;
    }
    return filled === half;
  };
  const pool = new cv.Mat(200, 200, cv.CV_8UC3);
  const samples = new Uint8Array(half * 6);
  const low = top + 0.35 * (bottom - top);
  const enough =
    pick((i, p) => fronts[i][p] > 0.9 && !near[p] && p / w > low, samples, 0) &&
    pick((i, p) => !!core[p] && !!matches[i][p], samples, half);
  if (!enough) {
    pool.delete();
    return plain();
  }
  pool.data.set(samples);
  const poolMask = new cv.Mat(200, 200, cv.CV_8U);
  for (let i = 0; i < half * 2; i++) poolMask.data[i] = i < half ? cv.GC_FGD : cv.GC_BGD;
  const back = new cv.Mat();
  const front = new cv.Mat();
  const rect = new cv.Rect(0, 0, 1, 1);
  cv.grabCut(pool, poolMask, rect, back, front, 1, cv.GC_INIT_WITH_MASK);

  const first = pictures.map((pic, i) => {
    const image = new cv.Mat(h, w, cv.CV_8UC3);
    image.data.set(pic);
    const mask = new cv.Mat(h, w, cv.CV_8U);
    for (let p = 0; p < size; p++) {
      mask.data[p] =
        fronts[i][p] <= 0.5 || (deep[p] && solid[i][p]) ? cv.GC_BGD : near[p] ? cv.GC_PR_FGD : cv.GC_FGD;
    }
    const b = back.clone();
    const f = front.clone();
    cv.grabCut(image, mask, rect, b, f, 1, cv.GC_EVAL_FREEZE_MODEL);
    let item: Mask = Uint8Array.from(mask.data as Uint8Array, (v) => (v === cv.GC_FGD || v === cv.GC_PR_FGD ? 1 : 0));
    [image, mask, b, f].forEach((m) => m.delete());
    item = largest(morph(item, w, h, cv.MORPH_OPEN, 5, 5, true), w, h);

    // Fill small holes over the turntable.
    const holes = areas(Uint8Array.from(item, (v) => 1 - v), w, h);
    const inside = new Int32Array(holes.count);
    for (let p = 0; p < size; p++) inside[holes.labels[p]] += near[p];
    for (let p = 0; p < size; p++) {
      const k = holes.labels[p];
      const area = holes.stats[k * 5 + 4];
      if (k && area < 0.01 * size && holes.stats[k * 5] > 0 && inside[k] > area / 2) item[p] = 1;
    }
    return item;
  });
  [pool, poolMask, back, front].forEach((m) => m.delete());

  // Neighbouring angles look alike, so they repair a frame that lost a piece.
  return first.map((own, i) => {
    const at = (d: number) => (i + d + N) % N;
    const [a1, a2, b1, b2] = [first[at(-1)], first[at(-2)], first[at(1)], first[at(2)]];
    const item = new Uint8Array(size);
    for (let p = 0; p < size; p++) {
      const beside = (a1[p] && (b1[p] || b2[p])) || (a2[p] && b1[p]);
      // Away from the turntable, the model must at least have had some doubt.
      const fill = near[p] ? fronts[i][p] > 0.5 && !(deep[p] && solid[i][p]) : fronts[i][p] > 0.2;
      item[p] = +(own[p] || (beside && fill));
    }
    // A dent in the sole right above the turntable is shadow.
    const span = morph(item, w, h, cv.MORPH_CLOSE, Math.floor(0.13 * w) | 1, 1);
    for (let p = 0; p < size; p++) {
      if (span[p] && near[p] && (!deep[p] || (!solid[i][p] && fronts[i][p] > 0.5))) item[p] = 1;
    }
    return largest(morph(item, w, h, cv.MORPH_OPEN, 5, 5, true), w, h);
  });
}

// The outline changes little from one angle to the next. A jump means a piece was lost
// or something else was kept.
function isUneven(masks: Mask[]) {
  const area = masks.map(sum);
  const N = area.length;
  if (N < 24) return false;
  return area.some((a, i) => {
    const beside = (area[(i + 1) % N] + area[(i - 1 + N) % N]) / 2;
    return a < 0.75 * beside || a > 1.33 * beside;
  });
}

function bounds(masks: ArrayLike<number>[], w: number, h: number, margin: number): Box {
  let [x0, y0, x1, y1] = [w, h, 0, 0];
  for (const mask of masks) {
    for (let p = 0; p < mask.length; p++) {
      if (mask[p] <= 0.5) continue;
      const x = p % w;
      const y = (p - x) / w;
      [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x + 1), Math.max(y1, y + 1)];
    }
  }
  if (x1 <= x0) throw new Error("หาตัวสินค้าในวิดีโอไม่เจอ");
  const m = margin * Math.max(x1 - x0, y1 - y0);
  x0 = Math.max(0, x0 - m);
  y0 = Math.max(0, y0 - m);
  return { x: x0, y: y0, w: Math.min(w, x1 + m) - x0, h: Math.min(h, y1 + m) - y0 };
}

async function cutOut({ frames, base }: Request) {
  say({ progress: "กำลังเปิดเครื่องมือ (ครั้งแรกโหลดราว 80 MB)" });
  cv = await loadOpenCv(base);
  const model = await loadModel(base);
  const images = await Promise.all(frames.map((f) => createImageBitmap(f)));
  const { width, height } = images[0];
  if (images.some((i) => i.width !== width || i.height !== height)) throw new Error("เฟรมมีขนาดไม่เท่ากัน");

  // Find the item first, so the model then sees it as large as possible.
  say({ progress: "กำลังหาตัวสินค้า" });
  const whole = { x: 0, y: 0, w: width, h: height };
  const fw = 256;
  const fh = Math.round((256 * height) / width);
  const looks = [];
  for (let k = 0; k < 6; k++) {
    looks.push(await foreground(model, images[Math.floor((k * images.length) / 6)], whole, fw, fh));
  }
  const found = bounds(looks, fw, fh, 0.12);
  const s = width / fw;
  const crop = { x: found.x * s, y: found.y * s, w: Math.min(found.w * s, width), h: Math.min(found.h * s, height) };

  const scale = Math.min(1, WORK / Math.max(crop.w, crop.h));
  const w = Math.round(crop.w * scale);
  const h = Math.round(crop.h * scale);
  const fronts: Float32Array[] = [];
  const pictures: Uint8Array[] = [];
  for (const [i, image] of images.entries()) {
    say({ progress: `กำลังลบพื้นหลัง ${i + 1}/${images.length}` });
    fronts.push(await foreground(model, image, crop, w, h));
    const { ctx } = surface(w, h);
    ctx.drawImage(image, crop.x, crop.y, crop.w, crop.h, 0, 0, w, h);
    pictures.push(soften(ctx.getImageData(0, 0, w, h).data, w, h));
  }
  await model.release();

  say({ progress: "กำลังแยกแท่นหมุนออก" });
  const masks = removeTurntable(pictures, fronts, w, h);

  // One crop for all frames, square, so the item keeps its place while turning.
  const tight = bounds(masks, w, h, 0.03);
  const side = Math.max(tight.w, tight.h);
  const px = Math.round(Math.min(OUT, side / scale));
  const k = px / side;
  const dx = (px - tight.w * k) / 2;
  const dy = (px - tight.h * k) / 2;

  const out: Blob[] = [];
  for (const [i, image] of images.entries()) {
    say({ progress: `กำลังทำภาพ ${i + 1}/${images.length}` });
    // Smooth the outline and move it in by about a pixel, so no background shows.
    const mask = new cv.Mat(h, w, cv.CV_32F);
    for (let p = 0; p < w * h; p++) mask.data32F[p] = masks[i][p];
    cv.GaussianBlur(mask, mask, new cv.Size(0, 0), 1.1);
    const edge = surface(w, h);
    const pixels = edge.ctx.createImageData(w, h);
    for (let p = 0; p < w * h; p++) pixels.data[p * 4 + 3] = 255 * Math.min(1, Math.max(0, (mask.data32F[p] - 0.45) / 0.45));
    edge.ctx.putImageData(pixels, 0, 0);
    mask.delete();

    const { canvas, ctx } = surface(px, px);
    ctx.drawImage(edge.canvas, tight.x, tight.y, tight.w, tight.h, dx, dy, tight.w * k, tight.h * k);
    ctx.globalCompositeOperation = "source-in";
    const u = 1 / scale;
    ctx.drawImage(
      image,
      crop.x + tight.x * u, crop.y + tight.y * u, tight.w * u, tight.h * u,
      dx, dy, tight.w * k, tight.h * k
    );
    // Safari cannot write WebP and gives PNG instead; both keep the transparency.
    out.push(await canvas.convertToBlob({ type: "image/webp", quality: 0.86 }));
    image.close();
  }
  say({ frames: out, uneven: isUneven(masks) });
}

self.onmessage = (e: MessageEvent<Request>) => {
  cutOut(e.data).catch((error) => say({ error: error instanceof Error ? error.message : String(error) }));
};
