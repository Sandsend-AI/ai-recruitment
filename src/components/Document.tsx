import type { Metadata } from "next";
import { content, type Locale } from "@/content";
import { CopyProvider } from "@/content/CopyProvider";
import { Preloader } from "./Preloader";
import "@/app/globals.css";

export function buildMetadata(locale: Locale): Metadata {
  const t = content[locale];
  return { title: t.title, description: t.description, robots: { index: false, follow: false } };
}

/** Shared <html> shell for each locale's root layout. */
export function Document({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return (
    <html lang={content[locale].htmlLang}>
      <body>
        <CopyProvider locale={locale}><Preloader />{children}</CopyProvider>
      </body>
    </html>
  );
}
