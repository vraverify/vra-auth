const FRAMES = 36;
// Large enough that the item is still sharp once the background is cut away.
const SPIN_SIDE = 1600;
const PHOTO_SIDE = 3024;

function toJpeg(
  source: CanvasImageSource,
  width: number,
  height: number,
  maxSide = SPIN_SIDE,
  quality = 0.82
) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext("2d")!.drawImage(source, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("อ่านภาพไม่สำเร็จ"))),
      "image/jpeg",
      quality
    )
  );
}

function once(video: HTMLVideoElement, event: string, start: () => void) {
  return new Promise<void>((resolve, reject) => {
    const fail = () => {
      done();
      reject(new Error("เบราว์เซอร์นี้เปิดวิดีโอไม่ได้ ลองแปลงเป็น MP4 (H.264)"));
    };
    const ok = () => {
      done();
      resolve();
    };
    const timer = setTimeout(fail, 20000);
    function done() {
      clearTimeout(timer);
      video.removeEventListener(event, ok);
      video.removeEventListener("error", fail);
    }
    video.addEventListener(event, ok);
    video.addEventListener("error", fail);
    start();
  });
}

// Re-encodes a photo before it goes public: this drops the location and other
// details a phone stores inside the file.
export async function cleanPhoto(file: File) {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(`เปิดรูป ${file.name} ไม่ได้ ลองแปลงเป็น JPG`);
  }
  const blob = await toJpeg(bitmap, bitmap.width, bitmap.height, PHOTO_SIDE, 0.9);
  bitmap.close();
  return blob;
}

// Takes 36 evenly spaced frames from one full turn, which runs from start to end (seconds).
export async function videoFrames(
  file: File,
  onProgress: (text: string) => void,
  start = 0,
  end = Infinity
) {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";

  try {
    await once(video, "loadedmetadata", () => {
      video.src = url;
      video.load();
    });
    // An iPhone only decodes pictures once the video has played.
    await video.play().catch(() => {});
    video.pause();

    const length = Math.min(end, video.duration) - start;
    if (!Number.isFinite(length) || length < 1) throw new Error("วิดีโอสั้นเกินไป");

    const frames: Blob[] = [];
    for (let i = 0; i < FRAMES; i++) {
      onProgress(`กำลังแยกเฟรม ${i + 1}/${FRAMES}`);
      // The offset makes sure the first seek moves, so "seeked" always fires.
      await once(video, "seeked", () => {
        video.currentTime = start + (length * i) / FRAMES + 0.01;
      });
      frames.push(await toJpeg(video, video.videoWidth, video.videoHeight));
    }
    return frames;
  } finally {
    video.removeAttribute("src");
    URL.revokeObjectURL(url);
  }
}

// Accepts one video of a full turn, or 8 to 72 photos in order.
export async function spinFrames(files: File[], onProgress: (text: string) => void) {
  if (files.length === 0) return [];
  if (files.length === 1 && files[0].type.startsWith("video/")) {
    return videoFrames(files[0], onProgress);
  }
  if (files.length < 8 || files.length > 72 || files.some((f) => !f.type.startsWith("image/"))) {
    throw new Error("มุมมอง 360° ใช้วิดีโอ 1 คลิป หรือรูป 8–72 รูป");
  }

  const ordered = [...files].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { numeric: true })
  );
  const frames: Blob[] = [];
  for (const [i, file] of ordered.entries()) {
    onProgress(`กำลังอ่านรูป ${i + 1}/${ordered.length}`);
    const bitmap = await createImageBitmap(file);
    frames.push(await toJpeg(bitmap, bitmap.width, bitmap.height));
    bitmap.close();
  }
  return frames;
}
