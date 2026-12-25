import Page from "@/components/Page";

export const metadata = { title: "Contact | VRA Verify" };

export default function ContactPage() {
  return (
    <Page
      title="Contact VRA"
      intro="Asking about a certificate? Include its ID so we can find it."
    >
      <dl className="border-t border-line text-lg">
        {[
          ["Email", <a key="e" className="underline underline-offset-4" href="mailto:vra.verify@gmail.com">vra.verify@gmail.com</a>],
          ["LINE", "@vraverify"],
          ["Facebook", "VRA Verify Rare Authentication"],
        ].map(([name, value]) => (
          <div key={name as string} className="grid sm:grid-cols-[1fr_2fr] gap-1 border-b border-line py-5">
            <dt className="text-silver">{name}</dt>
            <dd className="font-semibold break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </Page>
  );
}
