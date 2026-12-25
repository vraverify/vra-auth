"use client";

import Image from "next/image";
import { useRef, useState } from "react";

const REST = { x: 8, y: -26 };

// The VRA card as an object: drag (or use the arrow keys) to turn it over.
export default function NfcCard() {
  const [angle, setAngle] = useState(REST);
  const [dragging, setDragging] = useState(false);
  const last = useRef({ x: 0, y: 0 });

  function turn(dx: number, dy: number) {
    setAngle((a) => ({
      x: Math.max(-35, Math.min(35, a.x - dy)),
      y: a.y + dx,
    }));
  }

  const face =
    "absolute inset-0 rounded-[16px] bg-[#0c0d0f] border border-[#3a3e45] overflow-hidden [backface-visibility:hidden]";
  // A band of light that slides across the card as it turns.
  const sheen = {
    background: `linear-gradient(105deg, transparent 35%, rgba(255,255,255,.13) 50%, transparent 65%)`,
    backgroundSize: "300% 100%",
    backgroundPosition: `${50 + angle.y * 0.9}% 0`,
  };

  return (
    <div
      role="group"
      aria-label="VRA card. Drag or use the left and right arrow keys to turn it."
      tabIndex={0}
      className="w-full max-w-[420px] aspect-[1.586] cursor-grab active:cursor-grabbing select-none [perspective:1100px] rounded-2xl"
      style={{ touchAction: "pan-y" }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        last.current = { x: e.clientX, y: e.clientY };
        setDragging(true);
      }}
      onPointerMove={(e) => {
        if (!dragging) return;
        turn((e.clientX - last.current.x) * 0.6, (e.clientY - last.current.y) * 0.3);
        last.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") turn(-30, 0);
        if (e.key === "ArrowRight") turn(30, 0);
      }}
    >
      <div
        className="relative w-full h-full [transform-style:preserve-3d]"
        style={{
          transform: `rotateX(${angle.x}deg) rotateY(${angle.y}deg)`,
          transition: dragging ? "none" : "transform .35s ease-out",
        }}
      >
        {[-2, -1, 0, 1, 2].map((z) => (
          <div
            key={z}
            className="absolute inset-0 rounded-[16px] bg-[#5c6068]"
            style={{ transform: `translateZ(${z}px)` }}
          />
        ))}

        <div className={face} style={{ transform: "translateZ(3px)" }}>
          <Image
            src="/logo-mark.png"
            alt=""
            width={190}
            height={53}
            draggable={false}
            className="absolute left-[8%] top-[12%] w-[44%] h-auto"
            priority
          />
          <svg
            viewBox="0 0 24 24"
            className="absolute right-[8%] top-[11%] w-[10%]"
            fill="none"
            stroke="#c9ccd1"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden
          >
            <path d="M6 8.5a7 7 0 0 1 0 7M10 6a11 11 0 0 1 0 12M14 3.5a15 15 0 0 1 0 17" />
          </svg>
          <p className="wide absolute left-[8%] bottom-[11%] text-[#c9ccd1] text-lg">
            TAP TO VERIFY
          </p>
          <div className="absolute inset-0" style={sheen} />
        </div>

        <div className={face} style={{ transform: "rotateY(180deg) translateZ(3px)" }}>
          <p className="absolute left-[8%] top-[12%] right-[8%] text-[#c9ccd1] leading-snug">
            Hold the top of your phone against this card to open the certificate.
          </p>
          <p className="wide absolute left-[8%] bottom-[11%] text-[#c9ccd1]">vraverify.com</p>
          <div className="absolute inset-0" style={sheen} />
        </div>
      </div>
    </div>
  );
}
