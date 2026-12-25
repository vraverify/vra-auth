import Image from "next/image";
import Link from "next/link";

const LINKS = [
  ["/process", "Process"],
  ["/about", "About"],
  ["/contact", "Contact"],
];

export default function SiteHeader() {
  return (
    <header className="mx-auto max-w-6xl px-5 md:px-8 h-20 flex items-center justify-between">
      <Link href="/" aria-label="VRA home">
        <Image src="/logo-mark.png" alt="VRA" width={86} height={24} priority />
      </Link>
      <nav className="flex gap-5 md:gap-8 text-silver">
        {LINKS.map(([href, label]) => (
          <Link key={href} href={href} className="hover:text-ink py-2">
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
