"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { CERTIFICATE_FIELDS, type Certificate } from "@/lib/certificates";
import { requireAdmin } from "@/lib/require-admin";
import { cutName, rawName, spinInfo } from "@/lib/spin";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

const BUCKET = "certificate-images";
const SITE = "https://vraverify.com";
const CERTIFICATE_ID = /^VRA-SNK-\d{4}-\d{6,}$/;
const STATUSES = ["AUTHENTIC", "FAKE", "UNVERIFIED"];

type Db = ReturnType<typeof getSupabaseAdmin>;

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export type CertificateForm = {
  model_name: string;
  brand: string;
  model_number: string;
  size: string;
  condition: string;
  verified_at: string;
  inspector: string;
  status: string;
  notes: string;
};

export type Card = {
  id: string;
  url: string;
  status: string;
  tap_count: number;
  last_tapped_at: string | null;
};

type CardRow = Omit<Card, "url"> & { token: string };
const CARD_FIELDS = "id, token, status, tap_count, last_tapped_at";

function toCard({ token, ...row }: CardRow): Card {
  return { ...row, url: `${SITE}/c/${token}` };
}

// Next.js hides thrown messages in production, so errors are returned instead.
async function run<T>(
  work: (db: Db) => Promise<T>
): Promise<Result<T>> {
  try {
    await requireAdmin();
    return { ok: true, data: await work(getSupabaseAdmin()) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Unknown error" };
  }
}

function check(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

function publicUrls(db: Db, paths: string[]) {
  return paths.map((p) => db.storage.from(BUCKET).getPublicUrl(p).data.publicUrl);
}

// One-time upload links, so photos go straight to storage without opening it to the public.
function uploadLinks(db: Db, paths: string[]) {
  return Promise.all(
    paths.map(async (path) => {
      const { data, error } = await db.storage.from(BUCKET).createSignedUploadUrl(path);
      check(error);
      return { path, token: data!.token };
    })
  );
}

function photoPaths(certificateId: string, count: number) {
  if (!Number.isInteger(count) || count < 0 || count > 30) throw new Error("ใช้รูป 1–30 รูป");
  return Array.from(
    { length: count },
    (_, i) => `${certificateId}/${i + 1}-${randomUUID()}.jpg`
  );
}

function spinPaths(certificateId: string, count: number) {
  if (count === 0) return [];
  if (!Number.isInteger(count) || count < 8 || count > 72) {
    throw new Error("มุมมอง 360° ต้องมี 8–72 เฟรม");
  }
  const batch = randomUUID();
  return Array.from(
    { length: count },
    (_, i) => `${certificateId}/${rawName(batch, i)}`
  );
}

function checkInput(certificateId: string, form: CertificateForm, paths: string[]) {
  if (!CERTIFICATE_ID.test(certificateId)) throw new Error("Invalid certificate ID");
  if (!STATUSES.includes(form.status)) throw new Error("เลือกผลตรวจก่อน");
  if (!form.model_name.trim()) throw new Error("ใส่ชื่อรุ่นก่อน");
  if (!paths.every((p) => p.startsWith(`${certificateId}/`))) throw new Error("Invalid photo path");
}

function columns(form: CertificateForm) {
  return {
    model_name: form.model_name.trim(),
    brand: form.brand,
    model_number: form.model_number,
    size: form.size,
    condition: form.condition,
    verified_at: form.verified_at,
    inspector: form.inspector,
    status: form.status,
    notes: form.notes,
  };
}

// Reserves a certificate number together with its upload links.
export async function prepareCertificate(photoCount: number, spinCount: number) {
  return run(async (db) => {
    if (photoCount < 1) throw new Error("ใช้รูป 1–30 รูป");

    const { data, error } = await db.rpc("next_certificate_id");
    check(error);
    const certificateId = data as string;

    return {
      certificateId,
      photos: await uploadLinks(db, photoPaths(certificateId, photoCount)),
      spin: await uploadLinks(db, spinPaths(certificateId, spinCount)),
    };
  });
}

export async function createCertificate(
  certificateId: string,
  form: CertificateForm,
  photos: string[],
  spin: string[]
) {
  return run(async (db) => {
    checkInput(certificateId, form, [...photos, ...spin]);
    if (!photos.length) throw new Error("ต้องมีรูปอย่างน้อย 1 รูป");

    const images = publicUrls(db, photos);
    const { error } = await db.from("certificates").insert({
      certificate_id: certificateId,
      ...columns(form),
      images,
      image_url: images[0],
      spin_images: publicUrls(db, spin),
    });
    check(error);
    return certificateId;
  });
}

export async function prepareMedia(certificateId: string, photoCount: number, spinCount: number) {
  return run(async (db) => {
    if (!CERTIFICATE_ID.test(certificateId)) throw new Error("Invalid certificate ID");
    return {
      photos: await uploadLinks(db, photoPaths(certificateId, photoCount)),
      spin: await uploadLinks(db, spinPaths(certificateId, spinCount)),
    };
  });
}

// Replaced files must really go: an old photo may hold details the new one had removed.
async function removeFiles(db: Db, urls: (string | null)[]) {
  const old = new Set(
    urls.flatMap((url) => {
      const path = url?.split("#")[0].split(`/${BUCKET}/`)[1];
      return path ? [decodeURIComponent(path)] : [];
    })
  );
  if (!old.size) return;
  const { error } = await db.storage.from(BUCKET).remove([...old]);
  if (error) throw new Error(`บันทึกรูปใหม่แล้ว แต่ลบไฟล์เก่าไม่สำเร็จ: ${error.message}`);
}

async function readSpin(db: Db, certificateId: string) {
  if (!CERTIFICATE_ID.test(certificateId)) throw new Error("Invalid certificate ID");
  const { data, error } = await db
    .from("certificates")
    .select("spin_images")
    .eq("certificate_id", certificateId)
    .maybeSingle();
  check(error);
  if (!data) throw new Error("ไม่พบใบเซอร์นี้");
  const frames = (data.spin_images ?? []) as string[];
  return { frames, ...spinInfo(frames) };
}

async function writeSpin(db: Db, certificateId: string, frames: string[]) {
  const { error } = await db
    .from("certificates")
    .update({ spin_images: frames })
    .eq("certificate_id", certificateId);
  check(error);
}

// Once the background is removed, the frames from the video stay in storage under their
// own name. This finds them again.
function originalFrames(db: Db, certificateId: string, batch: string, count: number) {
  return publicUrls(
    db,
    Array.from({ length: count }, (_, i) => `${certificateId}/${rawName(batch, i)}`)
  );
}

export type PendingSpin = { certificateId: string; name: string; batch: string; frames: string[] };

// Certificates whose 360 view still shows the background, oldest first.
export async function listPendingSpins() {
  return run(async (db) => {
    const { data, error } = await db
      .from("certificates")
      .select("certificate_id, model_name, spin_images")
      .is("cancelled_at", null)
      .order("certificate_id", { ascending: false })
      .limit(500);
    check(error);
    return (data ?? [])
      .flatMap((row): PendingSpin[] => {
        const { state, batch } = spinInfo(row.spin_images);
        if (state !== "raw") return [];
        return [{ certificateId: row.certificate_id, name: row.model_name ?? "", batch, frames: row.spin_images }];
      })
      .reverse();
  });
}

export async function prepareCut(certificateId: string, batch: string, count: number) {
  return run(async (db) => {
    const now = await readSpin(db, certificateId);
    if (now.batch !== batch || now.state === "cut" || now.frames.length !== count) {
      throw new Error("มุมมอง 360° ของใบนี้เปลี่ยนไปแล้ว โหลดหน้าใหม่");
    }
    const attempt = randomBytes(4).toString("hex");
    return uploadLinks(
      db,
      Array.from({ length: count }, (_, i) => `${certificateId}/${cutName(batch, attempt, i)}`)
    );
  });
}

export async function saveCut(certificateId: string, batch: string, paths: string[]) {
  return run(async (db) => {
    const now = await readSpin(db, certificateId);
    if (now.batch !== batch || now.state === "cut" || now.frames.length !== paths.length) {
      throw new Error("มุมมอง 360° ของใบนี้เปลี่ยนไปแล้ว โหลดหน้าใหม่");
    }
    const urls = publicUrls(db, paths);
    const made = spinInfo(urls);
    if (made.state !== "cut" || made.batch !== batch || !paths.every((p) => p.startsWith(`${certificateId}/spin-cut-${batch}-`))) {
      throw new Error("Invalid photo path");
    }
    await writeSpin(db, certificateId, urls);
    return certificateId;
  });
}

// Puts the frames from the video back, and marks them so they are left alone.
export async function restoreSpin(certificateId: string) {
  return run(async (db) => {
    const now = await readSpin(db, certificateId);
    if (now.state !== "cut") throw new Error("ใบนี้ใช้ภาพเดิมอยู่แล้ว");

    const { data: files, error } = await db.storage
      .from(BUCKET)
      .list(certificateId, { limit: 1000, search: `spin-${now.batch}` });
    check(error);
    const names = new Set((files ?? []).map((f) => f.name));
    if (!now.frames.every((_, i) => names.has(rawName(now.batch, i)))) {
      throw new Error("ไม่พบเฟรมเดิมครบทุกภาพ จึงยังไม่เปลี่ยนอะไร");
    }
    const originals = originalFrames(db, certificateId, now.batch, now.frames.length);
    await writeSpin(db, certificateId, originals.map((url) => `${url}#keep`));
    await removeFiles(db, now.frames);
    return certificateId;
  });
}

// New photos or frames replace the old ones; an empty list keeps what is there.
export async function updateCertificate(
  certificateId: string,
  form: CertificateForm,
  photos: string[],
  spin: string[]
) {
  return run(async (db) => {
    checkInput(certificateId, form, [...photos, ...spin]);

    const { data: before, error: readError } = await db
      .from("certificates")
      .select("images, image_url, spin_images")
      .eq("certificate_id", certificateId)
      .maybeSingle();
    check(readError);
    if (!before) throw new Error("ไม่พบใบเซอร์นี้");

    const images = publicUrls(db, photos);
    const { error } = await db
      .from("certificates")
      .update({
        ...columns(form),
        ...(images.length ? { images, image_url: images[0] } : {}),
        ...(spin.length ? { spin_images: publicUrls(db, spin) } : {}),
      })
      .eq("certificate_id", certificateId);
    check(error);

    const old = spinInfo(before.spin_images);
    await removeFiles(db, [
      ...(images.length ? [...(before.images ?? []), before.image_url] : []),
      ...(spin.length ? before.spin_images ?? [] : []),
      ...(spin.length && old.state === "cut"
        ? originalFrames(db, certificateId, old.batch, before.spin_images.length)
        : []),
    ]);
    return certificateId;
  });
}

export async function listCertificates(search: string) {
  return run(async (db) => {
    let query = db
      .from("certificates")
      .select(CERTIFICATE_FIELDS)
      .order("certificate_id", { ascending: false })
      .limit(50);

    // Only plain characters: the filter below is a query language of its own.
    const term = search.replace(/[^\p{L}\p{N} -]/gu, " ").trim();
    if (term) {
      query = query.or(
        `certificate_id.ilike.*${term}*,model_name.ilike.*${term}*,brand.ilike.*${term}*`
      );
    }
    const { data, error } = await query.returns<Certificate[]>();
    check(error);
    return data ?? [];
  });
}

// Cancelling keeps the record and tells anyone who opens it. An empty reason restores it.
export async function setCancelled(certificateId: string, reason: string) {
  return run(async (db) => {
    const text = reason.trim();
    const { data, error } = await db
      .from("certificates")
      .update({
        cancelled_at: text ? new Date().toISOString() : null,
        cancel_reason: text || null,
      })
      .eq("certificate_id", certificateId)
      .select("certificate_id");
    check(error);
    if (!data?.length) throw new Error("ไม่พบใบเซอร์นี้");
    return certificateId;
  });
}

export type Change = {
  id: number;
  action: string;
  changed_at: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
};

export async function listHistory(certificateId: string) {
  return run(async (db) => {
    const { data, error } = await db
      .from("certificate_history")
      .select("id, action, changed_at, before, after")
      .eq("certificate_id", certificateId)
      .order("id", { ascending: false })
      .limit(100)
      .returns<Change[]>();
    check(error);
    return data ?? [];
  });
}

// Only a cancelled certificate can be deleted, so a live one is never lost by a mis-tap.
export async function deleteCertificate(certificateId: string) {
  return run(async (db) => {
    const { data: cert, error: readError } = await db
      .from("certificates")
      .select("cancelled_at")
      .eq("certificate_id", certificateId)
      .maybeSingle();
    check(readError);
    if (!cert) throw new Error("ไม่พบใบเซอร์นี้");
    if (!cert.cancelled_at) throw new Error("ยกเลิกใบเซอร์ก่อน แล้วจึงลบได้");

    const { data, error } = await db
      .from("certificates")
      .delete()
      .eq("certificate_id", certificateId)
      .select("certificate_id");
    check(error);
    if (!data?.length) throw new Error("ไม่พบใบเซอร์นี้");

    const bucket = db.storage.from(BUCKET);
    const { data: files, error: listError } = await bucket.list(certificateId, { limit: 1000 });
    check(listError);
    if (files?.length) {
      const { error: removeError } = await bucket.remove(
        files.map((f) => `${certificateId}/${f.name}`)
      );
      check(removeError);
    }
    return certificateId;
  });
}

export async function listCards(certificateId: string) {
  return run(async (db) => {
    const { data: cert, error: certError } = await db
      .from("certificates")
      .select("certificate_id")
      .eq("certificate_id", certificateId)
      .maybeSingle();
    check(certError);
    if (!cert) throw new Error("ไม่พบใบเซอร์นี้");

    const { data, error } = await db
      .from("nfc_cards")
      .select(CARD_FIELDS)
      .eq("certificate_id", certificateId)
      .order("created_at", { ascending: false });
    check(error);
    return (data as CardRow[]).map(toCard);
  });
}

export async function createCard(certificateId: string) {
  return run(async (db) => {
    const { data, error } = await db
      .from("nfc_cards")
      .insert({
        token: randomBytes(16).toString("base64url"),
        certificate_id: certificateId,
      })
      .select(CARD_FIELDS)
      .single();
    check(error);
    return toCard(data as CardRow);
  });
}

export async function revokeCard(cardId: string) {
  return run(async (db) => {
    const { data, error } = await db
      .from("nfc_cards")
      .update({ status: "revoked", revoked_at: new Date().toISOString() })
      .eq("id", cardId)
      .select("id");
    check(error);
    if (!data?.length) throw new Error("ไม่พบการ์ดนี้");
    return cardId;
  });
}
