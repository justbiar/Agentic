import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/lib/providers";
import { Navbar } from "./navbar";
import { ChainTicker } from "@/components/chain-ticker";
import { ToastContainer } from "@/components/toast";

export const metadata: Metadata = {
  title: "Agent Expertise — Monad Agent Quality Protocol",
  description:
    "Simulate agent quality evaluation on Monad. Fee pool, RANDAO jury selection, slashing, and rewards — all in the browser.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Space+Mono:wght@400;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans antialiased bg-[#F5F0EB] text-[#1A1A1A]">
        <Providers>
          <Navbar />
          <ChainTicker />
          <main className="min-h-[calc(100vh-7rem)]">{children}</main>
          <ToastContainer />
        </Providers>
      </body>
    </html>
  );
}
