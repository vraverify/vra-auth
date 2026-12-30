"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const FRICTION = 0.94; // how much speed is kept every 1/60 s after letting go

// Rotates the item by stepping through photos taken all the way around it.
// Drag to turn, flick to let it spin on.
export default function SpinViewer({ frames, name }: { frames: string[]; name: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const images = useRef<HTMLImageElement[]>([]);
  const angle = useRef(0); // in frames, with fractions
  const speed = useRef(0); // frames per 1/60 s
  const drag = useRef<{ x: number; time: number } | null>(null);
  const loop = useRef(0);
  const [frame, setFrame] = useState(0);
  const [loaded, setLoaded] = useState(0);
  const count = frames.length;
  const ready = loaded >= count;

  const turn = useCallback(
    (by: number) => {
      angle.current = (((angle.current + by) % count) + count) % count;
      setFrame(Math.floor(angle.current));
    },
    [count]
  );

  const stop = useCallback(() => {
    cancelAnimationFrame(loop.current);
    speed.current = 0;
  }, []);

  const glide = useCallback(() => {
    let last = performance.now();
    const tick = (now: number) => {
      const steps = Math.min(4, (now - last) / (1000 / 60));
      last = now;
      turn(speed.current * steps);
      speed.current *= FRICTION ** steps;
      if (Math.abs(speed.current) > 0.02) loop.current = requestAnimationFrame(tick);
    };
    loop.current = requestAnimationFrame(tick);
  }, [turn]);

  useEffect(() => {
    let live = true;
    images.current = frames.map((src) => {
      const img = new Image();
      img.onload = img.onerror = () => live && setLoaded((n) => n + 1);
      img.src = src;
      return img;
    });
    return () => {
      live = false;
    };
  }, [frames]);

  // One turn when everything is loaded, to show that it moves.
  useEffect(() => {
    if (!ready || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    speed.current = (count * (1 - FRICTION)) / 1.02;
    glide();
    return stop;
  }, [ready, count, glide, stop]);

  useEffect(() => {
    const img = images.current[frame];
    const el = canvas.current;
    if (!el || !img?.complete || !img.naturalWidth) return;
    if (el.width !== img.naturalWidth || el.height !== img.naturalHeight) {
      el.width = img.naturalWidth;
      el.height = img.naturalHeight;
    }
    const ctx = el.getContext("2d");
    ctx?.clearRect(0, 0, el.width, el.height); // frames can be transparent
    ctx?.drawImage(img, 0, 0);
  }, [frame, loaded]);

  function release() {
    if (!drag.current) return;
    // Held still before letting go: stay there.
    if (performance.now() - drag.current.time > 80) speed.current = 0;
    drag.current = null;
    if (speed.current) glide();
  }

  return (
    <div>
      <canvas
        ref={canvas}
        role="img"
        aria-label={`${name}, rotating view`}
        className="block w-full aspect-square object-contain bg-black cursor-grab active:cursor-grabbing select-none"
        style={{ touchAction: "pan-y" }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          stop();
          drag.current = { x: e.clientX, time: performance.now() };
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const now = performance.now();
          const by = ((e.clientX - drag.current.x) / e.currentTarget.clientWidth) * count;
          const ticks = Math.max(1, (now - drag.current.time) / (1000 / 60));
          speed.current = Math.max(-2, Math.min(2, 0.6 * speed.current + 0.4 * (by / ticks)));
          drag.current = { x: e.clientX, time: now };
          turn(by);
        }}
        onPointerUp={release}
        onPointerCancel={release}
      />
      <label className="flex items-center gap-4 px-1 pt-4 text-silver">
        <span>{ready ? "Rotate" : `Loading ${loaded} of ${count}`}</span>
        <input
          type="range"
          min={0}
          max={count - 1}
          value={frame}
          onChange={(e) => {
            stop();
            angle.current = Number(e.target.value);
            setFrame(angle.current);
          }}
          className="flex-1 accent-[#f2f3f5]"
        />
      </label>
    </div>
  );
}
