"use client";

import { useEffect, useState } from "react";
import { createCard } from "../actions";
import CertificateForm from "../CertificateForm";
import Camera from "./Camera";
import Done from "./Done";
import { loadDraft, saveDraft, type Draft } from "./draft";
import { SHOTS, type Shot } from "./shots";
import SpinVideo from "./SpinVideo";

function Thumb({ blob }: { blob: Blob }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const u = URL.createObjectURL(blob);
    const timer = setTimeout(() => setUrl(u), 0);
    return () => {
      clearTimeout(timer);
      URL.revokeObjectURL(u);
    };
  }, [blob]);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="" className="w-14 h-14 object-cover" /> : <span className="w-14 h-14" />;
}

export default function CapturePage() {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [open, setOpen] = useState<Shot | "spin" | null>(null);
  const [form, setForm] = useState(false);
  const [doneId, setDoneId] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [warning, setWarning] = useState("");

  useEffect(() => {
    loadDraft().then(setDraft);
  }, []);

  function update(next: Draft) {
    setDraft(next);
    saveDraft(next).then((ok) =>
      setWarning(ok ? "" : "เก็บรูปในเครื่องไม่ได้ อย่าปิดหน้านี้จนกว่าจะออกใบเซอร์")
    );
  }

  if (!draft) {
    return <main className="mx-auto max-w-lg px-5 pt-8 text-silver">กำลังโหลด</main>;
  }

  const missing = (d: Draft) => SHOTS.filter((s) => !d.photos[s.id]);
  const left = missing(draft).length;
  const count = SHOTS.length - left;

  function row(key: string, title: string, blob: Blob | undefined, target: Shot | "spin", note: string) {
    return (
      <li key={key}>
        <button
          className="w-full flex items-center gap-4 border-b border-line py-3 text-left cursor-pointer"
          onClick={() => setOpen(target)}
        >
          {blob ? <Thumb blob={blob} /> : <span className="w-14 h-14 border border-dashed border-[#4a4e56]" />}
          <span className="flex-1">{title}</span>
          <span className={blob ? "text-pass" : "text-silver"}>{blob ? (target === "spin" ? "ใส่แล้ว" : "ถ่ายแล้ว") : note}</span>
        </button>
      </li>
    );
  }

  return (
    <main className="mx-auto max-w-lg px-5 pt-6 pb-24">
      {doneId ? (
        <Done
          id={doneId}
          onNext={() => {
            setDoneId("");
            setAgreed(false);
          }}
        />
      ) : form ? (
        <CertificateForm
          cert={null}
          captured={{
            photos: SHOTS.flatMap((s) => draft.photos[s.id] ?? []),
            spin: draft.spin,
          }}
          onCancel={() => setForm(false)}
          onSaved={async (id) => {
            update({ photos: {}, spin: [] });
            // If this fails, the next screen still has the button to create the link.
            await createCard(id).catch(() => null);
            setForm(false);
            setDoneId(id);
          }}
        />
      ) : (
        <>
          <h1 className="wide text-3xl">ถ่ายสินค้า</h1>
          <p className="text-silver mt-2">
            {left === 0 ? "ครบทุกมุมแล้ว" : `ถ่ายแล้ว ${count} จาก ${SHOTS.length} มุม`}
          </p>
          {warning && (
            <p role="alert" className="text-hold mt-3">
              {warning}
            </p>
          )}

          <ul className="mt-6 border-t border-line">
            {SHOTS.map((s) => row(s.id, s.title, draft.photos[s.id], s, "ยังไม่ถ่าย"))}
            {row("spin", "วิดีโอหมุน 360°", draft.spin[0], "spin", "ไม่บังคับ")}
          </ul>

          {left > 0 && (
            <button className="btn btn-main w-full mt-8" onClick={() => setOpen(missing(draft)[0])}>
              {count === 0 ? "เริ่มถ่าย" : "ถ่ายมุมต่อไป"}
            </button>
          )}
          {count > 0 && (
            <div className="mt-8 space-y-4">
              <label className="flex gap-3">
                <input
                  type="checkbox"
                  className="w-5 h-5 mt-0.5 shrink-0 accent-[#f2f3f5]"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                />
                <span>เจ้าของยินยอมให้ลงรูป และไม่มีชื่อ เบอร์ หรือที่อยู่ในรูป</span>
              </label>
              <button
                className={`btn w-full ${left === 0 ? "btn-main" : ""}`}
                disabled={!agreed}
                onClick={() => setForm(true)}
              >
                {left === 0 ? "กรอกข้อมูลใบเซอร์" : `ไปต่อโดยขาด ${left} มุม`}
              </button>
              <button
                className="btn btn-danger w-full"
                onClick={() => {
                  if (confirm("ลบรูปที่ถ่ายไว้ทั้งหมดแล้วเริ่มใหม่?")) {
                    update({ photos: {}, spin: [] });
                    setAgreed(false);
                  }
                }}
              >
                เริ่มใหม่
              </button>
            </div>
          )}
        </>
      )}

      {open === "spin" && (
        <SpinVideo
          onClose={() => setOpen(null)}
          onFrames={(spin) => {
            update({ ...draft, spin });
            setOpen(null);
          }}
        />
      )}
      {open && open !== "spin" && (
        <Camera
          shot={open}
          onClose={() => setOpen(null)}
          onPhoto={(photo) => {
            const next = { ...draft, photos: { ...draft.photos, [open.id]: photo } };
            update(next);
            setOpen(missing(next)[0] ?? null);
          }}
        />
      )}
    </main>
  );
}
