"use client";

import { useEffect, useRef, useState } from "react";
import { videoFrames } from "../spin-frames";

// Turns an uploaded video into the 360 view. The two sliders mark one full turn.
export default function SpinVideo({
  onFrames,
  onClose,
}: {
  onFrames: (frames: Blob[]) => void;
  onClose: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [clip, setClip] = useState<{ file: File; url: string } | null>(null);
  const [length, setLength] = useState(0);
  const [range, setRange] = useState({ start: 0, end: 0 });
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");

  useEffect(() => () => void (clip && URL.revokeObjectURL(clip.url)), [clip]);

  function move(next: { start: number; end: number }, at: number) {
    setRange(next);
    if (video.current) {
      video.current.pause();
      video.current.currentTime = at;
    }
  }

  async function use() {
    if (!clip) return;
    setError("");
    video.current?.pause();
    setProgress("กำลังเปิดวิดีโอ");
    try {
      onFrames(await videoFrames(clip.file, setProgress, range.start, range.end));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setProgress("");
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black overflow-y-auto">
      <div className="max-w-lg mx-auto p-4 pb-10 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-semibold">วิดีโอหมุน 360°</h2>
          <button className="btn" onClick={onClose} disabled={!!progress}>
            ปิด
          </button>
        </div>

        {clip && (
          <video
            ref={video}
            src={clip.url}
            controls
            muted
            playsInline
            autoPlay
            className="w-full max-h-[50vh] bg-[#111]"
            onLoadedMetadata={(e) => {
              const seconds = e.currentTarget.duration;
              setLength(seconds);
              setRange({ start: 0, end: seconds });
            }}
            onError={() => setError("เปิดวิดีโอนี้ไม่ได้ ลองใช้ไฟล์ MP4 หรือ MOV จาก iPhone")}
          />
        )}

        {clip && length > 0 ? (
          <div className="space-y-4">
            <p className="text-silver">
              เลื่อนให้เริ่มและจบที่มุมเดียวกัน จะได้ครบ 1 รอบพอดี
            </p>
            {(["start", "end"] as const).map((key) => (
              <label key={key} className="block">
                <span className="flex justify-between">
                  <span>{key === "start" ? "จุดเริ่ม" : "จุดจบ"}</span>
                  <span className="tabular-nums">{range[key].toFixed(1)} วินาที</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={length}
                  step={0.05}
                  value={range[key]}
                  disabled={!!progress}
                  className="w-full mt-2 accent-[#f2f3f5]"
                  onChange={(e) => {
                    const value = Number(e.target.value);
                    // At least one second between the two marks.
                    const at =
                      key === "start"
                        ? Math.max(0, Math.min(value, range.end - 1))
                        : Math.min(length, Math.max(value, range.start + 1));
                    move({ ...range, [key]: at }, at);
                  }}
                />
              </label>
            ))}
          </div>
        ) : (
          !clip && (
            <p className="text-silver">
              ตั้งมือถือให้นิ่ง หมุนรองเท้าช้า ๆ ให้ครบอย่างน้อย 1 รอบ ราว 15–20 วินาที
              ถ่ายเกินมาได้ แล้วค่อยเลือกช่วงที่นี่
            </p>
          )
        )}

        {error && (
          <p role="alert" className="text-fail">
            {error}
          </p>
        )}

        {clip && (
          <button className="btn btn-main w-full" disabled={!!progress || length === 0} onClick={use}>
            {progress || "ใช้วิดีโอนี้"}
          </button>
        )}
        {!progress && (
          <label className={`btn w-full ${clip ? "" : "btn-main"}`}>
            {clip ? "เลือกวิดีโออื่น" : "เลือกหรือถ่ายวิดีโอ"}
            <input
              type="file"
              accept="video/*"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                setError("");
                setLength(0);
                setClip({ file, url: URL.createObjectURL(file) });
              }}
            />
          </label>
        )}
      </div>
    </div>
  );
}
