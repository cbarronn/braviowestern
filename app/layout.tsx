import type { Metadata } from "next";
import React, { Suspense } from "react";
import localFont from "next/font/local";
import "./globals.css";
import StoreLayoutShell from "@/components/layout/StoreLayoutShell";
import GoogleTagManager, { GTMNoScript } from "@/components/analytics/GoogleAnalytics";
import SiteAnalyticsTracker from "@/components/analytics/SiteAnalyticsTracker";
import LiveTextOverrides from "@/components/analytics/LiveTextOverrides";

const archivoBlack = localFont({
  src: "../public/brand/fonts/ArchivoBlack-Regular.ttf",
  variable: "--font-archivo-black",
  display: "swap",
});

const spaceGrotesk = localFont({
  src: "../public/brand/fonts/SpaceGrotesk-Variable.ttf",
  variable: "--font-space-grotesk",
  display: "swap",
});

export const metadata: Metadata = {
  title: "BRAVÍO | Western para la vida actual",
  description: "Botas y calzado de raíz western, construcción tradicional Goodyear Welt 360° y presencia contemporánea. Hechas en León, Guanajuato, México.",
  keywords: ["botas western", "bravio", "botas de piel", "leon guanajuato", "goodyear welt", "botas vaqueras contemporaneas"],
  icons: {
    icon: "/brand/logos/BRAVIO_cruz.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${archivoBlack.variable} ${spaceGrotesk.variable}`}>
      <body className="bg-white text-[#605246] min-h-screen flex flex-col font-sans selection:bg-[#5E1C23] selection:text-white">
        <GTMNoScript />
        <GoogleTagManager />
        <Suspense fallback={null}>
          <SiteAnalyticsTracker />
          <LiveTextOverrides />
        </Suspense>
        <StoreLayoutShell>{children}</StoreLayoutShell>
      </body>
    </html>
  );
}
