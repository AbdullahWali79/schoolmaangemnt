import type { Metadata } from "next";
import { Noto_Nastaliq_Urdu, Source_Sans_3 } from "next/font/google";
import type { ReactNode } from "react";
import { CITY, SCHOOL } from "@/lib/format";
import "./globals.css";

const latin = Source_Sans_3({ subsets: ["latin"], variable: "--latin" });
const urdu = Noto_Nastaliq_Urdu({ subsets: ["arabic"], weight: ["400", "700"], variable: "--urdu" });

export const metadata: Metadata = { title: `${SCHOOL}, ${CITY}`, robots: { index: false, follow: false } };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" className={`${latin.variable} ${urdu.variable}`}><body>{children}</body></html>;
}
