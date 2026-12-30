"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { listPendingSpins, type PendingSpin } from "../actions";
import { AlreadyCut, cutOut, isPhone, loadFrames, store } from "../cutout/cut-out";
import { unwrap } from "../upload";

const EVERY = 60 * 1000;
const LIMIT = 20 * 60 * 1000; // longest one item may take
const REFRESH = 12 * 60 * 60 * 1000; // a fresh page keeps the sign-in and the code up to date
const TRIES = 3;

type Entry = { id: string; name: string; ok: boolean; text: string; at: string };

const clock = () => new Date().toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });

// Reloading while the site is out of reach would leave a dead browser page behind.
async function reloadIfOnline() {
  const up = await fetch("/login", { cache: "no-store" }).then((r) => r.ok, () => false);
  if (up) location.reload();
}

// Left open on the Mac: finds new 360 views and removes their background.
export default function AutoPage() {
  const [status, setStatus] = useState("กำลังเริ่ม");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [awake, setAwake] = useState(false);
  const [phone, setPhone] = useState(false);
  const tries = useRef(new Map<string, number>());

  // Keeps the screen on while this page is in front.
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let live = true;
    async function hold() {
      if (document.visibilityState !== "visible") return;
      try {
        const got = await navigator.wakeLock.request("screen");
        if (!live) return void got.release();
        lock = got;
        setAwake(true);
        got.addEventListener("release", () => live && setAwake(false));
      } catch {
        if (live) setAwake(false);
      }
    }
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", hold);
      lock?.release();
    };
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let failures = 0;
    const stop = new AbortController();
    const started = Date.now();
    const log = (item: PendingSpin, ok: boolean, text: string) =>
      setEntries((old) => [{ id: item.certificateId, name: item.name, ok, text, at: clock() }, ...old].slice(0, 50));

    async function work(item: PendingSpin) {
      const count = (tries.current.get(item.batch) ?? 0) + 1;
      tries.current.set(item.batch, count);
      const say = (text: string) => !stop.signal.aborted && setStatus(`${item.certificateId}: ${text}`);
      try {
        say("กำลังโหลดเฟรม");
        const frames = await loadFrames(item.frames);
        const limit = AbortSignal.any([stop.signal, AbortSignal.timeout(LIMIT)]);
        const cut = await cutOut(frames, say, limit);
        if (cut.uneven) {
          tries.current.set(item.batch, TRIES);
          return log(item, false, "ตัดแล้วขอบไม่เรียบทุกมุม จึงยังใช้ภาพเดิม เปิดดูเองได้ที่ปุ่มลบพื้นหลัง 360° ในรายการใบเซอร์");
        }
        await store(item, cut.frames, say);
        log(item, true, "ลบพื้นหลังแล้ว");
      } catch (e) {
        if (stop.signal.aborted) return;
        if (e instanceof AlreadyCut) return void tries.current.set(item.batch, TRIES);
        const text = e instanceof Error ? e.message : "ทำไม่สำเร็จ";
        log(item, false, count < TRIES ? `${text} จะลองใหม่ให้เอง` : `${text} หยุดลองแล้ว`);
      }
    }

    async function round() {
      try {
        const pending = unwrap(await listPendingSpins());
        failures = 0;
        for (const item of pending) {
          if (stop.signal.aborted) return;
          if ((tries.current.get(item.batch) ?? 0) < TRIES) await work(item);
        }
        if (!stop.signal.aborted) setStatus(`รอใบใหม่ เช็กล่าสุด ${clock()}`);
        if (Date.now() - started > REFRESH) await reloadIfOnline();
      } catch {
        if (stop.signal.aborted) return;
        setStatus(`เชื่อมต่อระบบไม่ได้ จะลองใหม่ใน 1 นาที (${clock()})`);
        if (++failures >= 3) await reloadIfOnline();
      }
    }

    async function loop() {
      if (isPhone()) return setPhone(true);
      // One tab at a time, so two open pages do not do the same work.
      const mine = await navigator.locks.request("vra-auto", { ifAvailable: true }, async (lock) => {
        if (lock && !stop.signal.aborted) await round();
        return Boolean(lock);
      });
      if (stop.signal.aborted) return;
      if (!mine) setStatus("หน้านี้เปิดอยู่ในอีกแท็บแล้ว ใช้แท็บนั้นได้เลย");
      timer = setTimeout(loop, EVERY);
    }
    timer = setTimeout(loop, 0);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, []);

  return (
    <main className="mx-auto max-w-2xl px-5 md:px-8 pt-8 pb-24">
      <div className="flex items-center justify-between gap-4">
        <h1 className="wide text-3xl">ลบพื้นหลังออโต้</h1>
        <Link className="btn" href="/admin">
          ใบเซอร์
        </Link>
      </div>
      {phone ? (
        <p className="mt-8">หน้านี้ต้องเปิดบน Mac ด้วย Chrome มือถือมีหน่วยความจำไม่พอ</p>
      ) : (
        <>
          <p role="status" className="mt-8 text-xl tabular-nums">
            {status}
          </p>
          <p className="text-silver mt-3">
            เปิดหน้านี้ค้างไว้ ใบใหม่ที่มีวิดีโอ 360° จะถูกลบพื้นหลังให้เอง ถ้าผลไม่ดี กดใช้ภาพ 360° เดิมได้ในรายการใบเซอร์
          </p>
          <p className={`mt-3 ${awake ? "text-silver" : "text-hold"}`}>
            {awake
              ? "กันจอพักอยู่ อย่าพับฝาเครื่อง"
              : "ยังกันจอพักไม่ได้ วางหน้านี้ไว้ด้านหน้าสุดและเสียบชาร์จ"}
          </p>
          {entries.length > 0 && (
            <ul className="mt-10 border-t border-line">
              {entries.map((e, i) => (
                <li key={entries.length - i} className="border-b border-line py-4">
                  <p className="flex justify-between gap-4">
                    <a className="font-semibold underline underline-offset-4" href={`/cert/${e.id}`} target="_blank">
                      {e.id}
                    </a>
                    <span className="text-silver">{e.at}</span>
                  </p>
                  <p className="text-silver mt-1">{e.name}</p>
                  <p className={`mt-1 ${e.ok ? "text-pass" : "text-hold"}`}>{e.text}</p>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </main>
  );
}
