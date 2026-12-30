"use client";

import { useEffect, useRef, useState } from "react";
import SpinViewer from "@/components/SpinViewer";
import type { Certificate } from "@/lib/certificates";
import { spinInfo } from "@/lib/spin";
import { cutOut, isPhone, loadFrames, store } from "./cut-out";

export default function CutOut({ cert, onSaved }: { cert: Certificate; onSaved: () => void }) {
  const [phone] = useState(isPhone);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ blobs: Blob[]; urls: string[] } | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => () => result?.urls.forEach((u) => URL.revokeObjectURL(u)), [result]);

  async function start() {
    setError("");
    setResult(null);
    abort.current = new AbortController();
    try {
      setProgress("กำลังโหลดเฟรม");
      const frames = await loadFrames(cert.spin_images ?? []);
      const { frames: blobs } = await cutOut(frames, setProgress, abort.current.signal);
      setResult({ blobs, urls: blobs.map((b) => URL.createObjectURL(b)) });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setProgress("");
    }
  }

  async function save() {
    if (!result) return;
    setError("");
    setProgress("กำลังบันทึก");
    try {
      const { batch } = spinInfo(cert.spin_images);
      await store({ certificateId: cert.certificate_id, batch }, result.blobs, setProgress);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ ลองอีกครั้ง");
      setProgress("");
    }
  }

  return (
    <div className="mt-5 max-w-md space-y-4">
      {phone ? (
        <p className="text-silver">ขั้นนี้ใช้หน่วยความจำมาก เปิดหน้านี้บน Mac ด้วย Chrome แล้วกดปุ่มเดิม</p>
      ) : (
        <>
          {result ? (
            <>
              <SpinViewer frames={result.urls} name={cert.model_name ?? ""} />
              <p className="text-silver">
                หมุนดูให้ครบทุกด้าน ขอบรองเท้าต้องไม่แหว่งและไม่มีแท่นติดมา
                ภาพเดิมยังเก็บไว้ กลับไปใช้ได้ทุกเมื่อ
              </p>
            </>
          ) : (
            !progress && (
              <p className="text-silver">
                ตัดพื้นหลังและแท่นหมุนออก เหลือแต่ตัวสินค้า ทำในเครื่องนี้ และดูผลก่อนบันทึกได้
              </p>
            )
          )}
          {progress && (
            <p role="status" className="tabular-nums">
              {progress}
            </p>
          )}
          {error && (
            <p role="alert" className="text-fail">
              {error}
            </p>
          )}
          {!progress && (
            <div className="flex flex-wrap gap-2">
              {result && (
                <button className="btn btn-main" onClick={save}>
                  ใช้ภาพนี้แทนของเดิม
                </button>
              )}
              <button className={`btn ${result ? "" : "btn-main"}`} onClick={result ? () => setResult(null) : start}>
                {result ? "ไม่ใช้" : "เริ่มลบพื้นหลัง"}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
