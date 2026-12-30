import { prepareCut, saveCut, type PendingSpin } from "../actions";
import { unwrap, upload } from "../upload";
import type { Reply, Request } from "./cutout.worker";

export type Cut = { frames: Blob[]; uneven: boolean };
type Say = (text: string) => void;

// Phones do not have the memory for this step.
export const isPhone = () =>
  /iPhone|iPad|Android/.test(navigator.userAgent) ||
  (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export class AlreadyCut extends Error {}

export async function loadFrames(urls: string[]) {
  const frames = await Promise.all(
    urls.map(async (url) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error("โหลดเฟรม 360° ไม่สำเร็จ ลองอีกครั้ง");
      return response.blob();
    })
  );
  // Video frames are always JPEG. Anything else has been through this tool before.
  if (frames.some((f) => f.type !== "image/jpeg")) throw new AlreadyCut("ภาพชุดนี้ลบพื้นหลังแล้ว");
  return frames;
}

// Runs the cut-out in the background so the page stays responsive.
export function cutOut(frames: Blob[], onProgress: Say, signal: AbortSignal) {
  return new Promise<Cut>((resolve, reject) => {
    const worker = new Worker(new URL("./cutout.worker.ts", import.meta.url), { type: "module" });
    const finish = (done: () => void) => {
      worker.terminate();
      done();
    };
    signal.addEventListener("abort", () => finish(() => reject(new Error("หยุดก่อนทำเสร็จ"))));
    worker.onerror = () => finish(() => reject(new Error("เครื่องมือลบพื้นหลังหยุดทำงาน ลองใหม่ด้วย Chrome บน Mac")));
    worker.onmessage = (e: MessageEvent<Reply>) => {
      const reply = e.data;
      if ("progress" in reply) onProgress(reply.progress);
      else if ("error" in reply) finish(() => reject(new Error(reply.error)));
      else finish(() => resolve(reply));
    };
    worker.postMessage({ frames, base: location.origin } satisfies Request);
  });
}

// Puts the finished frames on the certificate. The frames from the video are kept.
export async function store({ certificateId, batch }: Pick<PendingSpin, "certificateId" | "batch">, frames: Blob[], say: Say) {
  const links = unwrap(await prepareCut(certificateId, batch, frames.length));
  const paths = await upload(links, frames, "เฟรม 360°", say);
  unwrap(await saveCut(certificateId, batch, paths));
}
