import type { Metadata, Viewport } from "next";
import { Noto_Sans_KR } from "next/font/google";
import "../style/globals.css";
import { Providers } from "@/app/providers";

const notoSans = Noto_Sans_KR({
  variable: "--font-sans",
  weight: ["400", "500", "600", "700", "800", "900"],
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "Budget Book",
  description: "내 돈의 흐름을 한눈에 — 계좌, 거래, 자산을 관리하는 가계부",
  icons: {
    icon: "/favicon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#121212",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className={notoSans.variable}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
