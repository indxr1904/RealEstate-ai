import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "EstateVoice | Property Advisor",
  description: "Real estate voice intelligence and lead qualification dashboard",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
