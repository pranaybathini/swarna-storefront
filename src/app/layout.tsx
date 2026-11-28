import type { Metadata, Viewport } from "next";
import { Bodoni_Moda, Instrument_Sans, JetBrains_Mono } from "next/font/google";
import { Providers } from "./providers";
import "./globals.css";

const bodoni = Bodoni_Moda({
  subsets: ["latin"],
  variable: "--font-bodoni",
  axes: ["opsz"],
  display: "swap",
});
const instrument = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-instrument",
  display: "swap",
});
const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
  weight: ["400", "500"],
});

/** Canonical origin for share cards: explicit setting, else Vercel's production domain, else local. */
function siteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL)
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3200";
}

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Swarna — fine jewellery, priced in the open", template: "%s · Swarna" },
  description:
    "An open-source Indian fine-jewellery store. Every price is weighed live: metal × today's rate + making + stones + GST, with the full breakup shown.",
  applicationName: "Swarna",
  authors: [{ name: "Pranay Bathini" }],
  creator: "Pranay Bathini",
  keywords: [
    "jewellery",
    "gold rate",
    "Indian jewellery",
    "open source",
    "Next.js",
    "three.js",
    "e-commerce showcase",
  ],
  openGraph: {
    type: "website",
    siteName: "Swarna",
    locale: "en_IN",
    title: "Swarna — fine jewellery, priced in the open",
    description:
      "Every price is weighed live: metal × today's rate + making + stones + GST, with the full breakup shown.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Swarna — fine jewellery, priced in the open",
    description:
      "An open-source Indian jewellery store showcase with live gold rates, 3D pieces and a transparent price breakup.",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbf8f2" },
    { media: "(prefers-color-scheme: dark)", color: "#12100e" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-IN"
      className={`${bodoni.variable} ${instrument.variable} ${jetbrains.variable}`}
    >
      <body className="min-h-dvh">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
