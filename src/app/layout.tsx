import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ORISIS KANBAN | Work smarter. Stay organized.",
  description: "A calmer place to plan projects and move work forward.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
