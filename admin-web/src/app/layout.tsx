import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VIPRA Connect — Admin Portal",
  description: "Verifier and administrator portal for VIPRA Connect member registry",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
