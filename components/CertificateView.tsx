import type { Certificate } from "@/lib/certificates";
import { splitNotes } from "@/lib/inspection";
import ItemViewer from "./ItemViewer";

const STATUS: Record<string, { label: string; text: string; color: string }> = {
  AUTHENTIC: { label: "PASS", text: "This item passed VRA inspection.", color: "text-pass" },
  FAKE: { label: "NOT PASS", text: "This item did not pass VRA inspection.", color: "text-fail" },
};
const UNVERIFIED = {
  label: "UNVERIFIED",
  text: "VRA has not confirmed this item.",
  color: "text-hold",
};

const CANCELLED = {
  label: "CANCELLED",
  text: "VRA has cancelled this certificate. Do not rely on it.",
  color: "text-fail",
};

export default function CertificateView({ cert }: { cert: Certificate }) {
  const status = cert.cancelled_at ? CANCELLED : STATUS[cert.status ?? ""] ?? UNVERIFIED;
  const { checks, text } = splitNotes(cert.notes);
  const name = cert.model_name || "Unnamed item";
  const photos = cert.images?.length ? cert.images : cert.image_url ? [cert.image_url] : [];

  const details = [
    ["Certificate ID", cert.certificate_id],
    ["Brand", cert.brand],
    ["Model number", cert.model_number],
    ["Size", cert.size],
    ["Condition", cert.condition],
    ["Checked on", cert.verified_at],
    ["Checked by", cert.inspector || "VRA"],
  ].filter(([, value]) => value);

  return (
    <main className="mx-auto max-w-6xl px-5 md:px-8 pt-4 md:pt-10 pb-24">
      <div className="grid lg:grid-cols-[1.15fr_1fr] lg:grid-rows-[auto_1fr] gap-x-16 gap-y-10">
        <div className="lg:col-start-2">
          <p className={`wide text-[2.75rem] md:text-6xl leading-none ${status.color}`}>{status.label}</p>
          <p className="text-silver mt-3">{status.text}</p>
          <h1 className="text-2xl md:text-3xl font-semibold leading-tight mt-8 text-balance">
            {name}
          </h1>
        </div>

        <div className="lg:col-start-1 lg:row-start-1 lg:row-span-2 min-w-0">
          <div className="lg:sticky lg:top-6">
            <ItemViewer photos={photos} spin={cert.spin_images ?? []} name={name} />
          </div>
        </div>

        <div className="lg:col-start-2 space-y-12 min-w-0">
          <dl className="border-t border-line">
            {details.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-6 border-b border-line py-3">
                <dt className="text-silver">{label}</dt>
                <dd className="font-semibold text-right break-words min-w-0">{value}</dd>
              </div>
            ))}
          </dl>

          {checks.length > 0 && !cert.cancelled_at && (
            <section>
              <h2 className="text-xl font-semibold">Inspection</h2>
              <dl className="mt-4 border-t border-line">
                {checks.map((check, i) => (
                  <div key={i} className="flex justify-between gap-6 border-b border-line py-3">
                    <dt>{check.name}</dt>
                    <dd
                      className={`font-semibold whitespace-nowrap ${
                        check.result === "PASS"
                          ? "text-pass"
                          : check.result === "N/A"
                          ? "text-silver"
                          : "text-fail"
                      }`}
                    >
                      {check.result}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {text && (
            <section>
              <h2 className="text-xl font-semibold">Notes</h2>
              <p className="mt-3 text-silver leading-relaxed whitespace-pre-wrap break-words">{text}</p>
            </section>
          )}

          <p className="border-l-2 border-signal pl-4 leading-relaxed">
            Before you buy, compare the item in hand with these photos, the size and the label
            codes. This certificate covers only the item shown here and is not a purchase
            guarantee.
          </p>
        </div>
      </div>
    </main>
  );
}
