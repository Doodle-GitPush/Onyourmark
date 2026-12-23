import type { Metadata, Viewport } from "next";
import { Host_Grotesk, Martian_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import "dialkit/styles.css";
import "./globals.css";

// Sans for sentences; mono for whatever the software itself says — buttons,
// file names, values, status.
const sans = Host_Grotesk({
  variable: "--font-ui-sans",
  subsets: ["latin"],
});

const mono = Martian_Mono({
  variable: "--font-ui-mono",
  subsets: ["latin"],
  axes: ["wdth"],
});

export const metadata: Metadata = {
  title: "OnYourMark — Brand decks from one SVG",
  description: "Drop in a logo and get a brand deck you can edit page by page: logo system, colour, typography, motion and 3D. Present it full screen or export a PDF.",
};

export const viewport: Viewport = { colorScheme: "light", themeColor: "#ffffff" };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <body className="font-sans antialiased" suppressHydrationWarning>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
