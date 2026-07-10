import type { Metadata } from "next";
import "./globals.css";
import { Footer, Header } from "@/components/Layout";

export const metadata: Metadata = {
  title: "GrowEasy AI CSV Importer",
  description:
    "Upload any CRM lead CSV and intelligently map it into GrowEasy CRM format using AI.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <div className="flex min-h-screen flex-col">
          <Header />
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
            {children}
          </main>
          <Footer />
        </div>
      </body>
    </html>
  );
}
