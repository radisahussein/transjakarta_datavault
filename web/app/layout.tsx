import type { Metadata } from "next";
import { Inter, Source_Serif_4 } from "next/font/google";
import "./globals.css";

const serif = Source_Serif_4({ subsets: ["latin"], variable: "--font-serif-face" });
const sans = Inter({ subsets: ["latin"], variable: "--font-sans-face" });

export const metadata: Metadata = {
  title: "TransJakarta ridership, April 2023",
  description: "Simulated TransJakarta trips modelled with dbt and DuckDB: ridership, fares, stops and peak hours.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
