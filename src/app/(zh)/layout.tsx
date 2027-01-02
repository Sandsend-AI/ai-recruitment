import type { Viewport } from "next";
import { buildMetadata, Document } from "@/components/Document";

export const metadata = buildMetadata("zh");
export const viewport: Viewport = { themeColor: "#FFFFFF" };

export default function ZhLayout({ children }: { children: React.ReactNode }) {
  return <Document locale="zh">{children}</Document>;
}
