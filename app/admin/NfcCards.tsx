"use client";

import { useCallback, useEffect, useState } from "react";
import { createCard, listCards, revokeCard, type Card } from "./actions";

export default function NfcCards({ certificateId }: { certificateId: string }) {
  const [cards, setCards] = useState<Card[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const result = await listCards(certificateId);
      if (result.ok) setCards(result.data);
      else setError(result.error);
    } catch {
      setError("เชื่อมต่อไม่ได้ ลองอีกครั้ง");
    }
  }, [certificateId]);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  async function change(work: () => Promise<{ ok: boolean; error?: string }>) {
    setBusy(true);
    setError("");
    try {
      const result = await work();
      if (!result.ok) setError(result.error ?? "บันทึกไม่สำเร็จ");
      await load();
    } catch {
      setError("เชื่อมต่อไม่ได้ ลองอีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  async function copy(card: Card) {
    try {
      await navigator.clipboard.writeText(card.url);
      setCopied(card.id);
    } catch {
      prompt("คัดลอกลิงก์นี้", card.url);
    }
  }

  return (
    <div className="mt-5 border-l-2 border-line pl-5 space-y-5">
      {error && (
        <p role="alert" className="text-fail">
          {error}
        </p>
      )}
      {cards === null && !error && <p className="text-silver">กำลังโหลด</p>}
      {cards?.length === 0 && (
        <p className="text-silver">ยังไม่มีการ์ด สร้างลิงก์ก่อน แล้วเขียนลงการ์ดด้วยแอป NFC Tools</p>
      )}
      {cards?.map((card) => (
        <div key={card.id}>
          <p className="break-all">{card.url}</p>
          <p className="text-silver mt-1">
            {card.status === "active" ? "ใช้งานได้" : "ยกเลิกแล้ว"} เปิดไปแล้ว {card.tap_count} ครั้ง
          </p>
          {card.status === "active" && (
            <div className="flex gap-2 mt-3">
              <button className="btn" onClick={() => copy(card)}>
                {copied === card.id ? "คัดลอกแล้ว" : "คัดลอกลิงก์"}
              </button>
              <button
                className="btn btn-danger"
                disabled={busy}
                onClick={() => {
                  if (confirm("ยกเลิกการ์ดใบนี้? เปิดใช้อีกไม่ได้")) {
                    change(() => revokeCard(card.id));
                  }
                }}
              >
                ยกเลิกการ์ด
              </button>
            </div>
          )}
        </div>
      ))}
      <button className="btn" disabled={busy || cards === null} onClick={() => change(() => createCard(certificateId))}>
        สร้างลิงก์การ์ด
      </button>
    </div>
  );
}
