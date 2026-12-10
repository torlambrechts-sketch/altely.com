import { APP_NAME, SITE_URL } from "@/lib/config";
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: APP_NAME, metadataBase: new URL(SITE_URL) };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
