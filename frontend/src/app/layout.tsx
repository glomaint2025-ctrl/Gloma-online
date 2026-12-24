import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Noto_Sans_Sinhala, Noto_Sans_Tamil, Poppins } from "next/font/google";
import LangProvider from "@/i18n/LangProvider";
import { requestLang } from "@/i18n/request";
import { site } from "@/config/site";
import KeyboardFit from "@/components/ui/KeyboardFit";
import "@/styles/globals.css";

const poppins = Poppins({ subsets: ["latin"], weight: ["300", "400", "500", "600", "700"], display: "swap", variable: "--font-sans" });
// figures, prices and labels in the store and seller screens
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], display: "swap", variable: "--font-mono" });
// Poppins has no Sinhala or Tamil letters. Not preloaded: a browser fetches these only when a page shows such letters.
const sinhala = Noto_Sans_Sinhala({ subsets: ["sinhala"], weight: "variable", display: "swap", preload: false, variable: "--font-si" });
const tamil = Noto_Sans_Tamil({ subsets: ["tamil"], weight: "variable", display: "swap", preload: false, variable: "--font-ta" });

export const metadata: Metadata = {
  ...(process.env.NEXT_PUBLIC_NOINDEX === "1" ? { robots: { index: false, follow: false } } : {}),
  metadataBase: new URL(site.url),
  title: { default: "Gloma Online | Start your dropshipping business in Sri Lanka", template: "%s | Gloma Online" },
  description: site.description,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: site.name,
    title: "Gloma Online | Start selling online without the stock",
    description: site.description,
    images: [{ url: "/og-gloma.jpg", width: 1200, height: 630, alt: "Gloma Online: start selling online without the stock" }],
  },
  twitter: { card: "summary_large_image", images: ["/og-gloma.jpg"] },
};

export const viewport: Viewport = { themeColor: "#081830", width: "device-width", initialScale: 1 };

const orgLd = {
  "@context": "https://schema.org",
  "@type": "OnlineStore",
  name: site.name,
  url: site.url,
  logo: `${site.url}/brand/gloma-logo.png`,
  description: site.description,
  areaServed: "LK",
  slogan: site.tagline,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await requestLang();
  return (
    <html lang={lang} className={`${poppins.variable} ${mono.variable} ${sinhala.variable} ${tamil.variable}`}>
      <body>
        <a href="#main" className="skip">Skip to content</a>
        <LangProvider lang={lang}>{children}</LangProvider>
        <KeyboardFit />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgLd) }} />
      </body>
    </html>
  );
}
