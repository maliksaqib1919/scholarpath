import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Footer } from "@/components/Footer";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ScholarPath — Overseas Scholarship Roadmap & Eligibility Finder",
  description:
    "Personalized overseas scholarship eligibility engine, upfront cost estimator, and month-by-month roadmap for Indian students.",
  authors: [
    { name: "Malik Saqib", url: "https://github.com/maliksaqib1919" },
    { name: "Abdul Hadi Qureshi" },
  ],
  creator: "Malik Saqib & Abdul Hadi Qureshi",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="flex min-h-screen flex-col overflow-x-hidden bg-slate-50 font-sans text-slate-900 antialiased selection:bg-indigo-100 selection:text-indigo-900">
        <div className="flex-1">{children}</div>
        <Footer />
      </body>
    </html>
  );
}
