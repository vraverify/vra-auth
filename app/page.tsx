import CertificateSearch from "@/components/CertificateSearch";
import NfcCard from "@/components/NfcCard";

const SHOWS = [
  ["The item itself", "Photos of the exact piece that was inspected, with a magnifier for stitching, labels and codes."],
  ["Each checkpoint", "A result for every part we looked at, from construction to labels and accessories."],
  ["Its status now", "The page reads our records each time it opens, so a cancelled card shows as cancelled."],
];

export default function HomePage() {
  return (
    <main className="mx-auto max-w-6xl px-5 md:px-8 pt-10 md:pt-20 pb-24">
      <div className="grid lg:grid-cols-[1.25fr_1fr] gap-14 lg:gap-16 items-center">
        <div>
          <h1 className="wide text-[2.6rem] md:text-7xl leading-[1.02]">
            Check the item before you buy it.
          </h1>
          <p className="text-silver text-lg md:text-xl mt-6 max-w-lg">
            Tap a VRA card with your phone, or enter the certificate ID to see the
            inspection results and photos.
          </p>
          <CertificateSearch />
        </div>
        <NfcCard />
      </div>

      <section className="mt-24 md:mt-32">
        <h2 className="wide text-2xl md:text-3xl">What a certificate shows</h2>
        <dl className="mt-8 grid md:grid-cols-3 gap-8 border-t border-line pt-6">
          {SHOWS.map(([title, text]) => (
            <div key={title}>
              <dt className="font-semibold text-lg">{title}</dt>
              <dd className="text-silver mt-2 leading-relaxed">{text}</dd>
            </div>
          ))}
        </dl>
      </section>
    </main>
  );
}
