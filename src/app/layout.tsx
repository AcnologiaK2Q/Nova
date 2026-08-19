import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/layout/shell";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const space = Space_Grotesk({ subsets: ["latin"], variable: "--font-space" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono-jet" });

export const metadata: Metadata = {
  title: "Nova: AI Personal Command Center",
  description:
    "Tell Nova what you want and it happens: tasks, calendar, projects, study plans and more.",
  icons: {
    icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><circle cx='50' cy='50' r='46' fill='none' stroke='%2322d3ee' stroke-width='6'/><circle cx='50' cy='50' r='30' fill='none' stroke='%2322d3ee' stroke-width='6' opacity='0.6'/><circle cx='50' cy='50' r='12' fill='%2322d3ee'/></svg>",
  },
};

export const viewport: Viewport = {
  themeColor: "#05070e",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${space.variable} ${mono.variable}`}>
      <body className="antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
