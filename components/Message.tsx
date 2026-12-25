export default function Message({
  title,
  text,
}: {
  title: string;
  text?: string;
}) {
  return (
    <main className="mx-auto max-w-6xl px-5 md:px-8 pt-16 md:pt-28 pb-24">
      <h1 className="wide text-4xl md:text-6xl leading-[1.05] max-w-3xl">{title}</h1>
      {text && <p className="text-silver text-lg mt-6 max-w-xl">{text}</p>}
    </main>
  );
}
