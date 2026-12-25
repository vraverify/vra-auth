import type { Metadata } from "next";
import CertificateView from "@/components/CertificateView";
import Message from "@/components/Message";
import { findCertificate } from "@/lib/certificates";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

// The page a customer lands on after tapping an NFC card.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

const unavailable = (
  <Message title="Unable to Check Right Now" text="Please try again in a moment." />
);
const invalid = (
  <Message
    title="Card Not Recognized"
    text="This card is not linked to a VRA certificate."
  />
);

async function findCard(token: string) {
  try {
    const db = getSupabaseAdmin();
    const { data: card, error } = await db
      .from("nfc_cards")
      .select("certificate_id, status")
      .eq("token", token)
      .maybeSingle();
    if (error) throw new Error(error.message);

    if (card?.status === "active") {
      const { error: tapError } = await db.rpc("record_card_tap", { p_token: token });
      if (tapError) console.error("record_card_tap:", tapError.message);
    }
    return { card, failed: false };
  } catch (e) {
    console.error("findCard:", e);
    return { card: null, failed: true };
  }
}

export default async function CardPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{22}$/.test(token)) return invalid;

  const { card, failed } = await findCard(token);
  if (failed) return unavailable;
  if (!card) return invalid;
  if (card.status !== "active") {
    return (
      <Message
        title="Card Cancelled"
        text="VRA has cancelled this card. Please contact us before buying this item."
      />
    );
  }
  if (!card.certificate_id) return invalid;

  const result = await findCertificate(card.certificate_id);
  if (result.failed) return unavailable;
  if (!result.cert) return invalid;

  return <CertificateView cert={result.cert} />;
}
