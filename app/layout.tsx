import "./globals.css";
import localFont from "next/font/local";
import SiteHeader from "@/components/SiteHeader";

const archivo = localFont({
  src: "./fonts/archivo.woff2",
  weight: "100 900",
  variable: "--font-archivo",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});

export const metadata = {
  title: "VRA Verify",
  description: "Check a VRA authentication certificate: inspection results and photos of the item.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={archivo.variable}>
      <body className="font-sans">
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}
