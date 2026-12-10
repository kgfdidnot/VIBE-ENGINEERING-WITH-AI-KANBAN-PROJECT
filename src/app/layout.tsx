import type { Metadata } from "next";
import { NightSky } from "@/components/NightSky";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ToastProvider } from "@/components/ToastProvider";
import { THEME_COLOR_NIGHT, THEME_INIT_SCRIPT } from "@/lib/theme";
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
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <meta name="theme-color" content={THEME_COLOR_NIGHT} />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full">
        <ThemeProvider>
          <ToastProvider>
            <NightSky />
            {children}
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
