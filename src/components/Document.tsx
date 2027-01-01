import type { Metadata } from "next";
import { Inter, Jost, Noto_Sans_SC } from "next/font/google";
import { content, type Locale } from "@/content";
import { CopyProvider } from "@/content/CopyProvider";
import "@/app/globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const jost = Jost({ subsets: ["latin"], variable: "--font-jost", display: "swap" });
const sc = Noto_Sans_SC({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-sc", display: "swap", preload: false });

export function buildMetadata(locale: Locale): Metadata {
  const t = content[locale];
  return { title: t.title, description: t.description, robots: { index: false, follow: false } };
}

/** Shared <html> shell for each locale's root layout. */
export function Document({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return (
    <html lang={content[locale].htmlLang} className={`${inter.variable} ${jost.variable} ${sc.variable}`}>
      <body><CopyProvider locale={locale}>{children}</CopyProvider></body>
    </html>
  );
}
