"use client";

import { useEffect, useState } from "react";
import type { Certificate } from "@/lib/certificates";
import { CHECKPOINTS, RESULTS, joinNotes, notesForEdit } from "@/lib/inspection";
import { supabase } from "@/lib/supabase";
import {
  createCertificate,
  listCertificates,
  prepareCertificate,
  prepareMedia,
  updateCertificate,
} from "./actions";
import { cleanPhoto, spinFrames } from "./spin-frames";

const FIELDS = [
  ["model_name", "ชื่อรุ่น", "text"],
  ["brand", "แบรนด์", "text"],
  ["model_number", "รหัสรุ่น (บนป้ายไซซ์)", "text"],
  ["size", "ไซซ์", "text"],
  ["condition", "สภาพ", "text"],
  ["verified_at", "วันที่ตรวจ", "date"],
  ["inspector", "ผู้ตรวจ", "text"],
] as const;

type Upload = { path: string; token: string };
type Outcome<T> = { ok: true; data: T } | { ok: false; error: string };

function unwrap<T>(result: Outcome<T>) {
  if (!result.ok) throw new Error(result.error);
  return result.data;
}

async function upload(targets: Upload[], files: Blob[], label: string, say: (t: string) => void) {
  let next = 0;
  let done = 0;
  async function worker() {
    while (next < targets.length) {
      const i = next++;
      const { error } = await supabase.storage
        .from("certificate-images")
        .uploadToSignedUrl(targets[i].path, targets[i].token, files[i], {
          contentType: files[i].type || "image/jpeg",
        });
      if (error) throw new Error(`${label} ${i + 1}: ${error.message}`);
      say(`กำลังส่ง${label} ${++done}/${targets.length}`);
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  return targets.map((t) => t.path);
}

export default function CertificateForm({
  cert,
  captured,
  onSaved,
  onCancel,
}: {
  cert: Certificate | null;
  // Taken in the capture tool; replaces the file pickers.
  captured?: { photos: Blob[]; spin: Blob[] };
  onSaved: (id: string) => void;
  onCancel: () => void;
}) {
  const saved = notesForEdit(cert?.notes ?? null);
  const [form, setForm] = useState({
    model_name: cert?.model_name ?? "",
    brand: cert?.brand ?? "",
    model_number: cert?.model_number ?? "",
    size: cert?.size ?? "",
    condition: cert?.condition ?? "",
    verified_at:
      cert?.verified_at ??
      new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" }),
    inspector: cert?.inspector ?? "",
    status: cert?.status ?? "",
    notes: saved.text,
  });
  const [checks, setChecks] = useState(saved.checks);
  const [photos, setPhotos] = useState<File[]>([]);
  const [spin, setSpin] = useState<File[]>([]);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");

  // New certificate: offer earlier models to copy from, and fill in who checked it.
  const [earlier, setEarlier] = useState<Certificate[]>([]);
  useEffect(() => {
    if (cert) return;
    let live = true;
    listCertificates("")
      .then((result) => {
        if (!live || !result.ok) return;
        const models = new Map(
          [...result.data]
            .reverse()
            .filter((c) => c.model_name)
            .map((c) => [`${c.model_name}|${c.model_number}`, c] as const)
        );
        setEarlier([...models.values()].reverse());
        const inspector = result.data.find((c) => c.inspector)?.inspector;
        if (inspector) setForm((f) => (f.inspector ? f : { ...f, inspector }));
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [cert]);

  const set = (key: keyof typeof form, value: string) => setForm({ ...form, [key]: value });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setProgress("กำลังบันทึก");
    const values = { ...form, notes: joinNotes(checks, form.notes) };

    try {
      const frames = captured ? captured.spin : await spinFrames(spin, setProgress);
      const images = [...(captured?.photos ?? [])];
      for (const [i, file] of photos.entries()) {
        setProgress(`กำลังเตรียมรูป ${i + 1}/${photos.length}`);
        images.push(await cleanPhoto(file));
      }
      let id: string;

      if (cert) {
        id = cert.certificate_id;
        const links =
          images.length || frames.length
            ? unwrap(await prepareMedia(id, images.length, frames.length))
            : { photos: [], spin: [] };
        const photoPaths = await upload(links.photos, images, "รูป", setProgress);
        const spinPaths = await upload(links.spin, frames, "เฟรม 360°", setProgress);
        unwrap(await updateCertificate(id, values, photoPaths, spinPaths));
      } else {
        const links = unwrap(await prepareCertificate(images.length, frames.length));
        id = links.certificateId;
        const photoPaths = await upload(links.photos, images, "รูป", setProgress);
        const spinPaths = await upload(links.spin, frames, "เฟรม 360°", setProgress);
        unwrap(await createCertificate(id, values, photoPaths, spinPaths));
      }
      onSaved(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ ลองอีกครั้ง");
    } finally {
      setProgress("");
    }
  }

  return (
    <form onSubmit={save} className="space-y-10">
      <div className="flex items-center justify-between gap-4">
        <h2 className="wide text-2xl">{cert ? `แก้ไข ${cert.certificate_id}` : "ข้อมูลใบเซอร์"}</h2>
        <button type="button" className="btn" onClick={onCancel} disabled={!!progress}>
          {captured ? "กลับไปหน้าถ่าย" : "ยกเลิก"}
        </button>
      </div>

      {earlier.length > 0 && (
        <label className="block">
          <span className="block pb-2">รุ่นเดียวกับที่เคยตรวจ (ไม่บังคับ)</span>
          <select
            className="field"
            defaultValue=""
            onChange={(e) => {
              const c = earlier[Number(e.target.value)];
              if (e.target.value === "" || !c) return;
              setForm((f) => ({
                ...f,
                model_name: c.model_name ?? "",
                brand: c.brand ?? "",
                model_number: c.model_number ?? "",
              }));
            }}
          >
            <option value="">เลือกเพื่อเติมชื่อรุ่น แบรนด์ และรหัสรุ่น</option>
            {earlier.map((c, i) => (
              <option key={c.certificate_id} value={i}>
                {[c.brand, c.model_name, c.model_number].filter(Boolean).join(" / ")}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className="grid sm:grid-cols-2 gap-5">
        <label>
          <span className="block pb-2">ผลตรวจ</span>
          <select
            className="field"
            required
            value={form.status}
            onChange={(e) => set("status", e.target.value)}
          >
            <option value="">เลือกผลตรวจ</option>
            <option value="AUTHENTIC">PASS</option>
            <option value="FAKE">NOT PASS</option>
            <option value="UNVERIFIED">UNVERIFIED</option>
          </select>
        </label>
        {FIELDS.map(([key, label, type]) => (
          <label key={key}>
            <span className="block pb-2">{label}</span>
            <input
              className="field"
              type={type}
              required={key === "model_name"}
              value={form[key]}
              onChange={(e) => set(key, e.target.value)}
            />
          </label>
        ))}
      </div>

      <fieldset>
        <legend className="text-lg font-semibold">จุดตรวจ</legend>
        <div className="mt-3 border-t border-line">
          {CHECKPOINTS.map((name) => (
            <label key={name} className="flex items-center justify-between gap-4 border-b border-line py-2">
              <span>{name}</span>
              <select
                className="field !w-40"
                value={checks[name] ?? ""}
                onChange={(e) => setChecks({ ...checks, [name]: e.target.value })}
              >
                <option value="">ไม่ได้บันทึก</option>
                {RESULTS.map((result) => (
                  <option key={result}>{result}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="block">
        <span className="block pb-2">หมายเหตุ (ลูกค้าเห็น)</span>
        <textarea
          className="field"
          rows={5}
          value={form.notes}
          onChange={(e) => set("notes", e.target.value)}
        />
      </label>

      {!captured && (
        <label className="block">
          <span className="block pb-2">{cert ? "เปลี่ยนรูปทั้งหมด (เว้นว่างถ้าใช้รูปเดิม)" : "รูปถ่าย (1–30 รูป)"}</span>
          <input
            className="field"
            type="file"
            accept="image/*"
            multiple
            required={!cert}
            onChange={(e) => setPhotos(Array.from(e.target.files ?? []))}
          />
          <span className="block pt-2 text-silver">รูปแรกจะแสดงเป็นรูปแรกบนใบเซอร์ ระบบลบพิกัดและข้อมูลมือถือออกจากรูปให้ทุกครั้ง</span>
        </label>
      )}

      {!captured && (
      <label className="block">
        <span className="block pb-2">
          มุมมอง 360° {cert?.spin_images?.length ? "(แทนที่ของเดิม)" : "(ไม่บังคับ)"}
        </span>
        <input
          className="field"
          type="file"
          accept="video/*,image/*"
          multiple
          onChange={(e) => setSpin(Array.from(e.target.files ?? []))}
        />
        <span className="block pt-2 text-silver">
          วิดีโอหมุนครบ 1 รอบพอดี 1 คลิป หรือรูป 8–72 รูปเรียงตามลำดับ ตั้งกล้องนิ่งแล้วหมุนสินค้า
        </span>
      </label>
      )}

      {error && (
        <p role="alert" className="text-fail">
          {error}
        </p>
      )}
      <button className="btn btn-main w-full" disabled={!!progress}>
        {progress || (cert ? "บันทึก" : "ออกใบเซอร์")}
      </button>
    </form>
  );
}
