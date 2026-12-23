import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";

const poppins = Poppins({ subsets: ["devanagari", "latin"], weight: ["400", "500", "600", "700"], display: "swap" });

// Poppins draws Marathi digits in Latin shapes, so Mukta supplies just those ten characters.
const digits = localFont({
  src: [
    { path: "../node_modules/@fontsource/mukta/files/mukta-devanagari-400-normal.woff2", weight: "400" },
    { path: "../node_modules/@fontsource/mukta/files/mukta-devanagari-600-normal.woff2", weight: "600" },
    { path: "../node_modules/@fontsource/mukta/files/mukta-devanagari-700-normal.woff2", weight: "700" },
  ],
  declarations: [{ prop: "unicode-range", value: "U+0966-096F" }],
  adjustFontFallback: false,
  display: "swap",
});

export const metadata: Metadata = {
  title: "Diet Tracker",
  description: "कुटुंबाच्या रोजच्या जेवणाची नोंद",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#000000" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="mr">
      <body style={{ fontFamily: `${digits.style.fontFamily}, ${poppins.style.fontFamily}, sans-serif` }}>{children}</body>
    </html>
  );
}
