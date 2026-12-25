import type { Guide } from "./shots";

// Outlines drawn over the camera so every item is framed the same way.
const PATHS: Record<Guide, string> = {
  side: "M8 66 C7 58 14 54 24 52 C34 50 42 42 48 36 C52 33 57 35 60 38 C68 44 78 42 84 37 C88 35 91 38 91 43 L93 66 Z M7 66 H94 V72 H9 Z",
  end: "M34 72 C31 54 33 34 41 27 C46 23 54 23 59 27 C67 34 69 54 66 72 Z M31 72 H69 V79 H31 Z",
  top: "M50 7 C63 7 67 22 65 38 C63 50 65 62 64 76 C63 88 58 93 50 93 C42 93 37 88 36 76 C35 62 37 50 35 38 C33 22 37 7 50 7 Z",
  label: "M14 28 H86 V72 H14 Z",
};

export default function GuideLines({ guide, flip }: { guide: Guide; flip?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden>
      <path d="M50 0 V100 M0 50 H100" stroke="#fff" strokeOpacity=".22" strokeWidth=".25" />
      <g transform={flip ? "translate(100 0) scale(-1 1)" : undefined} fill="none" strokeLinejoin="round">
        <path d={PATHS[guide]} stroke="#000" strokeOpacity=".5" strokeWidth="1.5" />
        <path d={PATHS[guide]} stroke="#fff" strokeWidth=".6" strokeDasharray="2 1.4" />
      </g>
    </svg>
  );
}
