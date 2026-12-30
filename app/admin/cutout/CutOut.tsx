"use client";

import { useEffect, useRef, useState } from "react";
import SpinViewer from "@/components/SpinViewer";
import type { Certificate } from "@/lib/certificates";
import { prepareMedia, updateSpin } from "../actions";
import { unwrap, upload } from "../upload";
import { cutOut } from "./cut-out";

// Phones do not have the memory for this step.
const isPhone = () => /iPhone|iPad|Android/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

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
      const frames = await Promise.all(
        (cert.spin_images ?? []).map(async (url) => {
          const response = await fetch(url);
          if (!response.ok) throw new Error("โหลดเฟรม 360° ไม่สำเร็จ ลองอีกครั้ง");
          return response.blob();
        })
      );
      const blobs = await cutOut(frames, setProgress, abort.current.signal);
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
      const id = cert.certificate_id;
      const links = unwrap(await prepareMedia(id, 0, result.blobs.length));
      const paths = await upload(links.spin, result.blobs, "เฟรม 360°", setProgress);
      unwrap(await updateSpin(id, paths));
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
                เมื่อบันทึก ภาพนี้จะแทนเฟรมเดิมถาวร เก็บวิดีโอต้นฉบับไว้ก่อน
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
