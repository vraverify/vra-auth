// The file name of a 360 frame says what it is, so nothing extra has to be stored:
//   spin-<batch>-00.jpg              straight from the video
//   spin-cut-<batch>-<try>-00.jpg    background removed; made from the frames of <batch>
//   spin-<batch>-00.jpg#keep         from the video, and to be left that way
const NAME = /\/spin-(cut-)?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(-[0-9a-f]{8})?-\d\d\.jpg(#keep)?$/;

export type SpinState = "none" | "raw" | "cut" | "keep";

export function spinInfo(frames: string[] | null): { state: SpinState; batch: string } {
  if (!frames || frames.length < 8) return { state: "none", batch: "" };
  const match = NAME.exec(frames[0]);
  if (!match) return { state: "keep", batch: "" };
  return { state: match[1] ? "cut" : match[4] ? "keep" : "raw", batch: match[2] };
}

const two = (i: number) => String(i).padStart(2, "0");
export const rawName = (batch: string, i: number) => `spin-${batch}-${two(i)}.jpg`;
export const cutName = (batch: string, attempt: string, i: number) => `spin-cut-${batch}-${attempt}-${two(i)}.jpg`;
