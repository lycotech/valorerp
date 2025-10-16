import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Valor ERP – Enterprise Resource Planning",
  description: "Valor ERP – Comprehensive ERP solution for inventory, sales, procurement, accounting, and more",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
    apple: "/apple-touch-icon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
        <html lang="en">
          <body className={inter.className}>
            {children}
          </body>
        </html>
  );
}
