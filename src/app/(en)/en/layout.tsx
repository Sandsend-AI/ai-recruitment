import type { Viewport } from "next";
import { buildMetadata, Document } from "@/components/Document";

export const metadata = buildMetadata("en");
export const viewport: Viewport = { themeColor: "#FFFFFF" };

export default function EnLayout({ children }: { children: React.ReactNode }) {
  return <Document locale="en">{children}</Document>;
}
