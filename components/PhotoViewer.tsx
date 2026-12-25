"use client";

import Image, { getImageProps } from "next/image";
import { useState } from "react";

const ZOOM = 3;
const LENS = 190;

type Lens = { x: number; y: number; bgX: number; bgY: number; w: number; h: number };

// Photos of the inspected item, with a magnifier over the full-size original.
export default function PhotoViewer({ photos, name }: { photos: string[]; name: string }) {
  const [index, setIndex] = useState(0);
  const [magnify, setMagnify] = useState(false);
  const [lens, setLens] = useState<Lens | null>(null);
  const [ratio, setRatio] = useState(1);
  const src = photos[index];

  // Large version, requested only once the magnifier is used.
  const large = getImageProps({ src, alt: "", width: 1920, height: 1920 }).props.src;

  function show(i: number) {
    setIndex((i + photos.length) % photos.length);
    setLens(null);
  }

  function move(e: React.PointerEvent<HTMLDivElement>) {
    const touch = e.pointerType !== "mouse";
    if (touch && !magnify) return;

    const box = e.currentTarget.getBoundingClientRect();
    const w = Math.min(box.width, box.height * ratio);
    const h = w / ratio;
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    const inX = x - (box.width - w) / 2;
    const inY = y - (box.height - h) / 2;
    if (inX < 0 || inY < 0 || inX > w || inY > h) return setLens(null);

    setLens({
      x: x - LENS / 2,
      // Keep the lens clear of the finger.
      y: touch ? y - LENS - 30 : y - LENS / 2,
      bgX: LENS / 2 - inX * ZOOM,
      bgY: LENS / 2 - inY * ZOOM,
      w: w * ZOOM,
      h: h * ZOOM,
    });
  }

  return (
    <div>
      <div
        className="relative aspect-square bg-black cursor-crosshair select-none"
        style={{ touchAction: magnify ? "none" : "auto" }}
        onPointerDown={move}
        onPointerMove={move}
        onPointerLeave={() => setLens(null)}
        onPointerUp={(e) => e.pointerType !== "mouse" && setLens(null)}
        onPointerCancel={() => setLens(null)}
      >
        <Image
          key={src}
          src={src}
          alt={`${name}, photo ${index + 1} of ${photos.length}`}
          fill
          loading="eager"
          sizes="(min-width: 1024px) 600px, 100vw"
          className="object-contain"
          draggable={false}
          onLoad={(e) => setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
        />
        {lens && (
          <div
            aria-hidden
            className="absolute z-10 rounded-full pointer-events-none border-[3px] border-[#c9ccd1] bg-black bg-no-repeat"
            style={{
              width: LENS,
              height: LENS,
              left: lens.x,
              top: lens.y,
              backgroundImage: `url("${large}")`,
              backgroundSize: `${lens.w}px ${lens.h}px`,
              backgroundPosition: `${lens.bgX}px ${lens.bgY}px`,
              backgroundOrigin: "border-box",
            }}
          />
        )}
      </div>

      <div className="flex items-center justify-between gap-3 pt-4">
        <div className="flex items-center gap-2">
          <button className="btn" onClick={() => show(index - 1)} aria-label="Previous photo">
            ‹
          </button>
          <span className="text-silver px-2 tabular-nums">
            {index + 1} of {photos.length}
          </span>
          <button className="btn" onClick={() => show(index + 1)} aria-label="Next photo">
            ›
          </button>
        </div>
        <button
          className={`btn hidden [@media(pointer:coarse)]:inline-flex ${magnify ? "btn-main" : ""}`}
          aria-pressed={magnify}
          onClick={() => {
            setMagnify(!magnify);
            setLens(null);
          }}
        >
          Magnify
        </button>
        <span className="text-silver [@media(pointer:coarse)]:hidden">
          Move over the photo to magnify
        </span>
      </div>

      <div className="grid grid-cols-6 gap-2 pt-4">
        {photos.map((photo, i) => (
          <button
            key={photo}
            onClick={() => show(i)}
            aria-label={`Show photo ${i + 1}`}
            aria-current={i === index}
            className={`relative aspect-square overflow-hidden border-2 cursor-pointer ${
              i === index ? "border-ink" : "border-transparent opacity-60 hover:opacity-100"
            }`}
          >
            <Image src={photo} alt="" fill sizes="110px" className="object-cover" />
          </button>
        ))}
      </div>
    </div>
  );
}
