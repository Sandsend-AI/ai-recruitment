import type { Viewport } from "next";
import { buildMetadata, Document } from "@/components/Document";

export const metadata = buildMetadata("zh");
export const viewport: Viewport = { themeColor: "#111726" };

export default function ZhLayout({ children }: { children: React.ReactNode }) {
  return <Document locale="zh">{children}</Document>;
}
