import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { product } from "@config";
import localFont from "next/font/local";
import "./globals.css";
// Loaded early, with a stand-in of the same width, so the page does not jump.
const face = localFont({ src: "../../node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2", weight: "200 800", variable: "--face", adjustFontFallback: "Arial" });
export const metadata: Metadata = {
  title: { default: `${product.name}: know which renewals a rate rise will hit`, template: `%s | ${product.name}` },
  description: "For independent insurance agencies. Ratebell matches your renewal list with the rate changes that insurers file with the state, and tells you which clients to re-shop, which to call and which to leave.",
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }] },
};
export const viewport: Viewport = { themeColor: "#14324a" };
export default function Layout({ children }: { children: ReactNode }) { return <html lang="en" className={face.variable}><body>{children}</body></html>; }
