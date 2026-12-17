import type { Metadata } from "next";
import {
  Chakra_Petch,
  JetBrains_Mono,
  Noto_Serif_Bengali,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";

const chakraPetch = Chakra_Petch({
  subsets: ["latin"],
  weight: ["600", "700"],
  style: ["normal", "italic"],
  variable: "--font-display",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
});

const notoSerifBengali = Noto_Serif_Bengali({
  subsets: ["bengali"],
  weight: ["600", "700"],
  variable: "--font-bengali",
});

export const metadata: Metadata = {
  title: "Kolkata Auto Rush — Kolkata Grand Prix",
  description:
    "3D arcade auto-rickshaw racer across North Kolkata galis, Howrah Bridge, and Park Street.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${chakraPetch.variable} ${plusJakarta.variable} ${jetbrainsMono.variable} ${notoSerifBengali.variable}`}
    >
      <body className="font-sans antialiased bg-[#070815] text-zinc-50 overflow-hidden">
        {children}
      </body>
    </html>
  );
}
