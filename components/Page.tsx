// Shared frame for the text pages (process, about, contact).
export default function Page({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto max-w-6xl px-5 md:px-8 pt-10 md:pt-20 pb-24">
      <h1 className="wide text-4xl md:text-6xl leading-[1.05] max-w-3xl">{title}</h1>
      {intro && <p className="text-silver text-lg md:text-xl mt-6 max-w-2xl">{intro}</p>}
      <div className="mt-14 md:mt-20 space-y-16">{children}</div>
    </main>
  );
}

export function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="grid md:grid-cols-[1fr_2fr] gap-6 border-t border-line pt-6">
      <h2 className="text-xl font-semibold">{title}</h2>
      <div className="max-w-2xl space-y-4 text-silver leading-relaxed">{children}</div>
    </section>
  );
}
