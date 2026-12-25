"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import NfcCards from "../NfcCards";
import { qrImage, saveQR } from "../qr";

const STEPS = [
  "กดคัดลอกลิงก์การ์ดด้านบน",
  "เปิดแอป NFC Tools เลือก Write แล้ว Add a record แล้ว URL",
  "วางลิงก์ โดยลบ https:// ที่ซ้ำออก แล้วกด OK",
  "กด Write แล้วแตะการ์ดที่ขอบบนของ iPhone ลิงก์ใหม่จะทับของเดิม",
  "แตะการ์ดอีกครั้งเพื่อเช็คว่าเปิดใบเซอร์ถูกคู่",
];

export default function Done({ id, onNext }: { id: string; onNext: () => void }) {
  const [qr, setQr] = useState("");

  useEffect(() => {
    let live = true;
    qrImage(id).then((url) => live && setQr(url));
    return () => {
      live = false;
    };
  }, [id]);

  return (
    <div className="space-y-12">
      <div>
        <h1 className="wide text-3xl">ออกใบเซอร์แล้ว</h1>
        <p className="text-silver mt-2">{id}</p>
        <Link className="btn mt-5" href={`/cert/${id}`} target="_blank">
          เปิดดูใบเซอร์
        </Link>
      </div>

      <section>
        <h2 className="text-xl font-semibold">การ์ด NFC</h2>
        <NfcCards certificateId={id} />
        <ol className="list-decimal pl-5 mt-6 space-y-2 text-silver">
          {STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p className="mt-4 text-silver">ล็อกการ์ดหลังเช็คแล้วเท่านั้น ล็อกแล้วแก้ลิงก์ไม่ได้อีก</p>
      </section>

      <section>
        <h2 className="text-xl font-semibold">QR</h2>
        {qr && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qr} alt={`QR ของ ${id}`} className="w-48 h-48 mt-4" />
        )}
        <button className="btn mt-4" onClick={() => saveQR(id)}>
          บันทึกหรือแชร์ QR
        </button>
      </section>

      <button className="btn btn-main w-full" onClick={onNext}>
        ถ่ายสินค้าชิ้นต่อไป
      </button>
    </div>
  );
}
