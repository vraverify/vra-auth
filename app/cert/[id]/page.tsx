import CertificateView from "@/components/CertificateView";
import Message from "@/components/Message";
import { findCertificate } from "@/lib/certificates";

export const dynamic = "force-dynamic";

export default async function CertificatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { cert, failed } = await findCertificate(id);

  if (failed) {
    return <Message title="Unable to Check Right Now" text="Please try again in a moment." />;
  }
  if (!cert) return <Message title="Certificate Not Found" />;

  return <CertificateView cert={cert} />;
}
