"use client";

import { useEffect, useRef, useState } from "react";
import { cleanPhoto } from "../spin-frames";
import GuideLines from "./GuideLines";
import type { Shot } from "./shots";

// The middle square of the live picture, which is exactly what the screen shows.
function grab(video: HTMLVideoElement, maxSide: number, quality: number) {
  const side = Math.min(video.videoWidth, video.videoHeight);
  if (!side) return Promise.reject(new Error("กล้องยังไม่พร้อม"));
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.min(side, maxSide);
  canvas
    .getContext("2d")!
    .drawImage(
      video,
      (video.videoWidth - side) / 2,
      (video.videoHeight - side) / 2,
      side,
      side,
      0,
      0,
      canvas.width,
      canvas.height
    );
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("ถ่ายไม่สำเร็จ"))), "image/jpeg", quality)
  );
}

export default function Camera({
  shot,
  onPhoto,
  onClose,
}: {
  shot: Shot;
  onPhoto: (photo: Blob) => void;
  onClose: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<{ blob: Blob; url: string } | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let live = true;

    async function start() {
      try {
        if (!navigator.mediaDevices) throw new Error("insecure");
        const s = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" }, width: { ideal: 3840 }, height: { ideal: 2160 } },
        });
        if (!live) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        if (video.current) {
          video.current.srcObject = s;
          await video.current.play();
        }
        if (live) setReady(true);
      } catch {
        if (live) setError("เปิดกล้องไม่ได้ อนุญาตกล้องให้เว็บนี้ใน Safari หรือใช้ปุ่มกล้อง iPhone ด้านล่าง");
      }
    }
    start();

    return () => {
      live = false;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview.url)), [preview]);

  const review = (blob: Blob) => setPreview({ blob, url: URL.createObjectURL(blob) });

  async function takePhoto() {
    try {
      review(await grab(video.current!, 3024, 0.92));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col overflow-y-auto">
      <div className="flex items-center justify-between gap-4 p-4">
        <h2 className="text-xl font-semibold">{shot.title}</h2>
        <button className="btn" onClick={onClose}>
          ปิด
        </button>
      </div>

      <div className="relative w-full max-w-[min(100%,65vh)] mx-auto aspect-square bg-[#111] overflow-hidden shrink-0">
        <video ref={video} playsInline muted className="absolute inset-0 w-full h-full object-cover" />
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview.url} alt="รูปที่ถ่าย" className="absolute inset-0 w-full h-full object-contain bg-black" />
        ) : (
          <GuideLines guide={shot.guide} flip={shot.flip} />
        )}
      </div>

      <div className="p-4 pb-8 space-y-4 w-full max-w-lg mx-auto">
        <p className="text-silver">
          {preview
            ? "ดูว่าคมชัดและอยู่ในกรอบ"
            : shot.hint}
        </p>
        {error && (
          <p role="alert" className="text-fail">
            {error}
          </p>
        )}

        {preview ? (
          <div className="grid grid-cols-2 gap-3">
            <button className="btn" onClick={() => setPreview(null)}>
              ถ่ายใหม่
            </button>
            <button
              className="btn btn-main"
              onClick={() => {
                onPhoto(preview.blob);
                setPreview(null);
              }}
            >
              ใช้รูปนี้
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <label className="btn text-center">
              กล้อง iPhone
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  try {
                    review(await cleanPhoto(file));
                  } catch (err) {
                    setError((err as Error).message);
                  }
                }}
              />
            </label>
            <button className="btn btn-main" disabled={!ready} onClick={takePhoto}>
              ถ่าย
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
