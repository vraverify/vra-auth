"use client";

import { useEffect, useRef, useState } from "react";

// Rotates the item by stepping through photos taken all the way around it.
export default function SpinViewer({ frames, name }: { frames: string[]; name: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const images = useRef<HTMLImageElement[]>([]);
  const drag = useRef<{ x: number; frame: number } | null>(null);
  const [frame, setFrame] = useState(0);
  const [loaded, setLoaded] = useState(0);
  const count = frames.length;

  useEffect(() => {
    let live = true;
    images.current = frames.map((src) => {
      const img = new Image();
      img.onload = () => live && setLoaded((n) => n + 1);
      img.src = src;
      return img;
    });
    return () => {
      live = false;
    };
  }, [frames]);

  useEffect(() => {
    const img = images.current[frame];
    const el = canvas.current;
    if (!el || !img?.complete || !img.naturalWidth) return;
    el.width = img.naturalWidth;
    el.height = img.naturalHeight;
    el.getContext("2d")?.drawImage(img, 0, 0);
  }, [frame, loaded]);

  const step = (n: number) => setFrame((((n % count) + count) % count));

  return (
    <div>
      <canvas
        ref={canvas}
        role="img"
        aria-label={`${name}, rotating view`}
        className="block w-full aspect-square object-contain bg-black cursor-ew-resize select-none"
        style={{ touchAction: "pan-y" }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, frame };
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const turns = (e.clientX - drag.current.x) / e.currentTarget.clientWidth;
          step(drag.current.frame + Math.round(turns * count));
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      />
      <label className="flex items-center gap-4 px-1 pt-4 text-silver">
        <span>{loaded < count ? `Loading ${loaded} of ${count}` : "Rotate"}</span>
        <input
          type="range"
          min={0}
          max={count - 1}
          value={frame}
          onChange={(e) => step(Number(e.target.value))}
          className="flex-1 accent-[#f2f3f5]"
        />
      </label>
    </div>
  );
}
