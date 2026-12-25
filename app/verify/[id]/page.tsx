import { redirect } from "next/navigation";

// Old address. The certificate page shows the real result for every status.
export default async function VerifyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/cert/${encodeURIComponent(id)}`);
}
