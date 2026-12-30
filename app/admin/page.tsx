"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Certificate } from "@/lib/certificates";
import { spinInfo } from "@/lib/spin";
import { deleteCertificate, listCertificates, restoreSpin, setCancelled } from "./actions";
import CertificateForm from "./CertificateForm";
import CutOut from "./cutout/CutOut";
import History from "./History";
import NfcCards from "./NfcCards";
import { saveQR } from "./qr";

const LABEL: Record<string, string> = { AUTHENTIC: "PASS", FAKE: "NOT PASS" };
const COLOR: Record<string, string> = { AUTHENTIC: "text-pass", FAKE: "text-fail" };

export default function AdminPage() {
  const [search, setSearch] = useState("");
  const [certs, setCerts] = useState<Certificate[] | null>(null);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState<{ cert: Certificate | null } | null>(null);
  const [cardsFor, setCardsFor] = useState("");
  const [historyFor, setHistoryFor] = useState("");
  const [cutFor, setCutFor] = useState("");

  const load = useCallback(async (term: string) => {
    try {
      const result = await listCertificates(term);
      if (result.ok) setCerts(result.data);
      else setMessage(result.error);
    } catch {
      setMessage("เชื่อมต่อไม่ได้ โหลดหน้าใหม่อีกครั้ง");
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => load(search), 250);
    return () => clearTimeout(timer);
  }, [search, load]);

  async function cancel(id: string, reason: string) {
    try {
      const result = await setCancelled(id, reason);
      setMessage(!result.ok ? result.error : reason ? `ยกเลิก ${id} แล้ว` : `เปิดใช้ ${id} อีกครั้งแล้ว`);
    } catch {
      setMessage("เชื่อมต่อไม่ได้ ดูรายการก่อนลองอีกครั้ง");
    }
    setHistoryFor("");
    await load(search);
  }

  async function restore(id: string) {
    if (!confirm(`กลับไปใช้ภาพจากวิดีโอเดิมของ ${id}? ภาพที่ลบพื้นหลังแล้วจะถูกลบ`)) return;
    try {
      const result = await restoreSpin(id);
      setMessage(result.ok ? `${id} กลับไปใช้ภาพเดิมแล้ว` : result.error);
    } catch {
      setMessage("เชื่อมต่อไม่ได้ ดูรายการก่อนลองอีกครั้ง");
    }
    await load(search);
  }

  async function remove(id: string) {
    if (!confirm(`ลบ ${id} และรูปทั้งหมด? กู้คืนไม่ได้ และการ์ดที่ผูกไว้จะใช้ไม่ได้`)) return;
    try {
      const result = await deleteCertificate(id);
      setMessage(result.ok ? `ลบ ${id} แล้ว` : result.error);
    } catch {
      setMessage("เชื่อมต่อไม่ได้ ดูรายการก่อนลองอีกครั้ง");
    }
    await load(search);
  }

  return (
    <main className="mx-auto max-w-4xl px-5 md:px-8 pt-8 pb-24">
      {form ? (
        <CertificateForm
          cert={form.cert}
          onCancel={() => setForm(null)}
          onSaved={(id) => {
            setMessage(`บันทึก ${id} แล้ว`);
            setForm(null);
            setCardsFor(id);
            load(search);
          }}
        />
      ) : (
        <>
          <div className="flex items-center justify-between gap-4">
            <h1 className="wide text-3xl whitespace-nowrap">ใบเซอร์</h1>
            <div className="flex flex-wrap justify-end gap-2">
              <Link className="btn" href="/admin/auto">
                ลบพื้นหลังออโต้
              </Link>
              <button className="btn" onClick={() => setForm({ cert: null })}>
                อัปโหลดรูปเอง
              </button>
              <Link className="btn btn-main" href="/admin/capture">
                ถ่ายสินค้าใหม่
              </Link>
            </div>
          </div>

          <input
            className="field mt-8"
            aria-label="ค้นหาใบเซอร์"
            placeholder="ค้นหาจากเลขใบ รุ่น หรือแบรนด์"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <p role="status" className="text-silver min-h-6 mt-3">
            {message}
          </p>

          {certs === null ? (
            !message && <p className="text-silver mt-4">กำลังโหลด</p>
          ) : certs.length === 0 ? (
            <p className="text-silver mt-4">
              {search ? "ไม่พบใบเซอร์ที่ตรงกับคำค้น" : "ยังไม่มีใบเซอร์ เริ่มจากถ่ายสินค้าใหม่"}
            </p>
          ) : (
            <ul className="mt-4 border-t border-line">
              {certs.map((cert) => {
                const id = cert.certificate_id;
                const spin = spinInfo(cert.spin_images);
                return (
                  <li key={id} className="border-b border-line py-5">
                    <div className="flex justify-between gap-4">
                      <div className="min-w-0">
                        <p className="font-semibold">{cert.model_name || "Unnamed item"}</p>
                        <p className="text-silver mt-1">{id}</p>
                        {cert.cancel_reason && (
                          <p className="text-silver mt-1">เหตุผล: {cert.cancel_reason}</p>
                        )}
                      </div>
                      <p className={`font-semibold whitespace-nowrap ${
                          cert.cancelled_at ? "text-silver" : COLOR[cert.status ?? ""] ?? "text-hold"
                        }`}>
                        {cert.cancelled_at ? "ยกเลิกแล้ว" : LABEL[cert.status ?? ""] ?? "UNVERIFIED"}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 mt-4">
                      <a className="btn" href={`/cert/${id}`} target="_blank">
                        เปิดดู
                      </a>
                      <button className="btn" onClick={() => setForm({ cert })}>
                        แก้ไข
                      </button>
                      <button
                        className="btn"
                        aria-expanded={cardsFor === id}
                        onClick={() => setCardsFor(cardsFor === id ? "" : id)}
                      >
                        การ์ด NFC
                      </button>
                      <button className="btn" onClick={() => saveQR(id)}>
                        QR
                      </button>
                      <button
                        className="btn"
                        aria-expanded={historyFor === id}
                        onClick={() => setHistoryFor(historyFor === id ? "" : id)}
                      >
                        ประวัติ
                      </button>
                      {(spin.state === "raw" || (spin.state === "keep" && spin.batch)) && (
                        <button
                          className="btn"
                          aria-expanded={cutFor === id}
                          onClick={() => setCutFor(cutFor === id ? "" : id)}
                        >
                          ลบพื้นหลัง 360°
                        </button>
                      )}
                      {spin.state === "cut" && (
                        <button className="btn" onClick={() => restore(id)}>
                          ใช้ภาพ 360° เดิม
                        </button>
                      )}
                      {cert.cancelled_at ? (
                        <>
                          <button className="btn" onClick={() => cancel(id, "")}>
                            เปิดใช้อีกครั้ง
                          </button>
                          <button className="btn btn-danger" onClick={() => remove(id)}>
                            ลบถาวร
                          </button>
                        </>
                      ) : (
                        <button
                          className="btn btn-danger"
                          onClick={() => {
                            const reason = prompt(`เหตุผลที่ยกเลิก ${id} (อย่าใส่ชื่อหรือข้อมูลลูกค้า)`);
                            if (reason?.trim()) cancel(id, reason);
                          }}
                        >
                          ยกเลิกใบ
                        </button>
                      )}
                    </div>
                    {cardsFor === id && <NfcCards certificateId={id} />}
                    {cutFor === id && (
                      <CutOut
                        cert={cert}
                        onSaved={() => {
                          setMessage(`เปลี่ยนภาพ 360° ของ ${id} แล้ว`);
                          setCutFor("");
                          load(search);
                        }}
                      />
                    )}
                    {historyFor === id && <History certificateId={id} />}
                  </li>
                );
              })}
            </ul>
          )}
          {certs?.length === 50 && (
            <p className="text-silver mt-4">แสดง 50 ใบล่าสุด ค้นหาเพื่อดูใบเก่ากว่า</p>
          )}
          <form method="post" action="/logout" className="mt-16">
            <button className="btn">ออกจากระบบ</button>
          </form>
        </>
      )}
    </main>
  );
}
