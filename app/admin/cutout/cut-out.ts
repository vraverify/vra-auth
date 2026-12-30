import type { Reply, Request } from "./cutout.worker";

// Runs the cut-out in the background so the page stays responsive.
export function cutOut(frames: Blob[], onProgress: (text: string) => void, signal: AbortSignal) {
  return new Promise<Blob[]>((resolve, reject) => {
    const worker = new Worker(new URL("./cutout.worker.ts", import.meta.url), { type: "module" });
    const finish = (done: () => void) => {
      worker.terminate();
      done();
    };
    signal.addEventListener("abort", () => finish(() => reject(new Error("ยกเลิกแล้ว"))));
    worker.onerror = () => finish(() => reject(new Error("เครื่องมือลบพื้นหลังหยุดทำงาน ลองใหม่ด้วย Chrome บน Mac")));
    worker.onmessage = (e: MessageEvent<Reply>) => {
      const reply = e.data;
      if ("progress" in reply) onProgress(reply.progress);
      else if ("error" in reply) finish(() => reject(new Error(reply.error)));
      else finish(() => resolve(reply.frames));
    };
    worker.postMessage({ frames, base: location.origin } satisfies Request);
  });
}
