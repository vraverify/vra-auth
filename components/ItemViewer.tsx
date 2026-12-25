"use client";

import { useState } from "react";
import PhotoViewer from "./PhotoViewer";
import SpinViewer from "./SpinViewer";

export default function ItemViewer({
  photos,
  spin,
  name,
}: {
  photos: string[];
  spin: string[];
  name: string;
}) {
  const hasSpin = spin.length >= 8;
  const [view, setView] = useState<"spin" | "photos">(hasSpin ? "spin" : "photos");

  return (
    <div>
      {hasSpin && photos.length > 0 && (
        <div className="flex gap-2 pb-4">
          {(["spin", "photos"] as const).map((v) => (
            <button
              key={v}
              className={`btn ${view === v ? "btn-main" : ""}`}
              aria-pressed={view === v}
              onClick={() => setView(v)}
            >
              {v === "spin" ? "360° view" : "Photos"}
            </button>
          ))}
        </div>
      )}
      {view === "spin" && hasSpin ? (
        <SpinViewer frames={spin} name={name} />
      ) : photos.length > 0 ? (
        <PhotoViewer photos={photos} name={name} />
      ) : (
        <p className="text-silver border border-line p-6">No photos on this certificate.</p>
      )}
    </div>
  );
}
