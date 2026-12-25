import Page, { Section } from "@/components/Page";
import { CHECKPOINTS } from "@/lib/inspection";

export const metadata = { title: "Process | VRA Verify" };

const STEPS = [
  ["Send the item", "Contact us, then submit the item with its box, tags and accessories if you have them."],
  ["Inspection", "We check the item part by part and photograph it."],
  ["Review", "The findings are reviewed before a result is recorded."],
  ["Certificate", "The item gets its own certificate ID with the result, checkpoints and photos."],
  ["Card", "A VRA card linked to the certificate opens it with a tap."],
];

export default function ProcessPage() {
  return (
    <Page
      title="How an item is checked"
      intro="What happens from the moment an item reaches us, and how to read the result."
    >
      <Section title="Steps">
        <ol className="space-y-6">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="grid grid-cols-[2.5rem_1fr]">
              <span className="wide text-ink text-xl">{i + 1}</span>
              <div>
                <h3 className="text-ink font-semibold text-lg">{title}</h3>
                <p className="mt-1">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </Section>

      <Section title="What we check on sneakers">
        <ul className="grid sm:grid-cols-2 gap-x-8">
          {CHECKPOINTS.map((name) => (
            <li key={name} className="border-b border-line py-3 text-ink">
              {name}
            </li>
          ))}
        </ul>
        <p>Checkpoints that do not apply to an item are marked N/A.</p>
      </Section>

      <Section title="Reading the result">
        <dl className="space-y-4">
          <div>
            <dt className="text-pass font-semibold">PASS</dt>
            <dd>The item passed our inspection.</dd>
          </div>
          <div>
            <dt className="text-fail font-semibold">NOT PASS</dt>
            <dd>The item did not pass our inspection.</dd>
          </div>
          <div>
            <dt className="text-hold font-semibold">UNVERIFIED</dt>
            <dd>We could not reach a result for this item.</dd>
          </div>
        </dl>
      </Section>

      <Section title="Using a VRA card">
        <p>
          Unlock your phone and hold it against the card. On an iPhone, use the top edge. On
          Android, use the middle of the back, with NFC switched on. Tap the link that appears
          and check that the address starts with vraverify.com.
        </p>
        <p>
          Then compare the item in hand with the photos, size and label codes on the page. If
          anything differs, contact us before you pay.
        </p>
      </Section>
    </Page>
  );
}
