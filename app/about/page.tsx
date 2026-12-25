import Page, { Section } from "@/components/Page";

export const metadata = { title: "About | VRA Verify" };

export default function AboutPage() {
  return (
    <Page
      title="Independent authentication"
      intro="VRA (Verify Rare Authentication) inspects sneakers, designer handbags, luxury goods, apparel and collectibles, and records what it finds."
    >
      <Section title="What we do">
        <p>
          We inspect the item, photograph it and record the result under its own certificate ID.
          Anyone with the ID or the VRA card can open that record.
        </p>
      </Section>
      <Section title="What we don’t do">
        <p>
          VRA is not a marketplace. We are not a party to any sale, and a certificate is not a
          purchase guarantee and does not include compensation.
        </p>
      </Section>
      <Section title="What a certificate covers">
        <p>
          A certificate describes one item on the day it was inspected. It does not cover other
          items, or changes made to the item afterwards. A card can be moved or copied, so always
          compare the item with the photos on the certificate.
        </p>
      </Section>
    </Page>
  );
}
