import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Noto_Serif_Bengali } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
});

const notoSerifBengali = Noto_Serif_Bengali({
  subsets: ["bengali"],
  weight: ["600", "700"],
  variable: "--font-bengali",
});

export const metadata: Metadata = {
  title: "Kolkata Auto Rush",
  description:
    "3D endless-runner through North Kolkata galis and Howrah Bridge in a classic green-and-yellow auto-rickshaw.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} ${notoSerifBengali.variable}`}
    >
      <body className="font-sans antialiased bg-zinc-950 text-zinc-50 overflow-hidden">
        {children}
      </body>
    </html>
  );
}
