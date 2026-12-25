"use client";

import { useEffect, useState } from "react";
import { listHistory, type Change } from "./actions";

const ACTION: Record<string, string> = { insert: "ออกใบ", update: "แก้ไข", delete: "ลบ" };
const FIELD: Record<string, string> = {
  status: "ผลตรวจ",
  model_name: "ชื่อรุ่น",
  brand: "แบรนด์",
  model_number: "รหัสรุ่น",
  size: "ไซซ์",
  condition: "สภาพ",
  verified_at: "วันที่ตรวจ",
  inspector: "ผู้ตรวจ",
  notes: "จุดตรวจและหมายเหตุ",
  images: "รูป",
  spin_images: "มุมมอง 360°",
  cancelled_at: "ยกเลิกเมื่อ",
  cancel_reason: "เหตุผลที่ยกเลิก",
};

function show(value: unknown) {
  if (Array.isArray(value)) return `${value.length} รูป`;
  return value === null || value === undefined || value === "" ? "ว่าง" : String(value);
}

function changes({ before, after }: Change) {
  if (!before || !after) return [];
  return Object.keys(FIELD).filter(
    (key) => JSON.stringify(before[key] || null) !== JSON.stringify(after[key] || null)
  );
}

export default function History({ certificateId }: { certificateId: string }) {
  const [items, setItems] = useState<Change[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    listHistory(certificateId)
      .then((result) => {
        if (!live) return;
        if (result.ok) setItems(result.data);
        else setError(result.error);
      })
      .catch(() => live && setError("เชื่อมต่อไม่ได้ ลองอีกครั้ง"));
    return () => {
      live = false;
    };
  }, [certificateId]);

  if (error) return <p role="alert" className="text-fail mt-5">{error}</p>;
  if (!items) return <p className="text-silver mt-5">กำลังโหลด</p>;
  if (items.length === 0) {
    return <p className="text-silver mt-5">ยังไม่มีประวัติ ระบบจะเริ่มบันทึกจากการแก้ไขครั้งต่อไป</p>;
  }

  return (
    <ol className="mt-5 border-l-2 border-line pl-5 space-y-5">
      {items.map((item) => (
        <li key={item.id}>
          <p className="font-semibold">
            {ACTION[item.action] ?? item.action}{" "}
            <span className="text-silver font-normal">
              {new Date(item.changed_at).toLocaleString("th-TH", {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "Asia/Bangkok",
              })}
            </span>
          </p>
          {changes(item).map((key) => (
            <p key={key} className="text-silver mt-1 break-words whitespace-pre-wrap">
              {FIELD[key]}: {show(item.before?.[key])} เป็น {show(item.after?.[key])}
            </p>
          ))}
        </li>
      ))}
    </ol>
  );
}
