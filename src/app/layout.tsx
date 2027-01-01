import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_SC } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const sc = Noto_Sans_SC({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-sc", display: "swap", preload: false });

export const metadata: Metadata = {
  title: "招聘对齐助手 · 沙尘彼岸",
  description: "先对齐老板、HR 和用人主管的期望，再分析简历。",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#060F1D" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" className={`${inter.variable} ${sc.variable}`}>
      <body>{children}</body>
    </html>
  );
}
