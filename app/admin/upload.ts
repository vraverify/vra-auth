import { supabase } from "@/lib/supabase";

type Upload = { path: string; token: string };
type Outcome<T> = { ok: true; data: T } | { ok: false; error: string };

export function unwrap<T>(result: Outcome<T>) {
  if (!result.ok) throw new Error(result.error);
  return result.data;
}

export async function upload(targets: Upload[], files: Blob[], label: string, say: (t: string) => void) {
  let next = 0;
  let done = 0;
  async function worker() {
    while (next < targets.length) {
      const i = next++;
      const { error } = await supabase.storage
        .from("certificate-images")
        .uploadToSignedUrl(targets[i].path, targets[i].token, files[i], {
          contentType: files[i].type || "image/jpeg",
        });
      if (error) throw new Error(`${label} ${i + 1}: ${error.message}`);
      say(`กำลังส่ง${label} ${++done}/${targets.length}`);
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  return targets.map((t) => t.path);
}
