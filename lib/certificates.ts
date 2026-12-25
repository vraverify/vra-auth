import { supabase } from "./supabase";

export type Certificate = {
  certificate_id: string;
  model_name: string | null;
  brand: string | null;
  model_number: string | null;
  size: string | null;
  condition: string | null;
  verified_at: string | null;
  inspector: string | null;
  status: string | null;
  notes: string | null;
  images: string[] | null;
  image_url: string | null;
  spin_images: string[] | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
};

export const CERTIFICATE_FIELDS =
  "certificate_id, model_name, brand, model_number, size, condition, verified_at, inspector, status, notes, images, image_url, spin_images, cancelled_at, cancel_reason";

// failed = the database could not be read, which is not the same as "not found".
export async function findCertificate(id: string) {
  const { data, error } = await supabase
    .from("certificates")
    .select(CERTIFICATE_FIELDS)
    .eq("certificate_id", id)
    .maybeSingle<Certificate>();

  if (error) console.error("findCertificate:", error.message);
  return { cert: data, failed: Boolean(error) };
}
