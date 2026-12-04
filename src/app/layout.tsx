import type { Metadata } from "next";
import {
  Cedarville_Cursive,
  Geist,
  Geist_Mono,
  Inter,
  Source_Serif_4,
} from "next/font/google";
import { AppShell } from "@/components/layout/app-shell";
import { AppProvider } from "@/components/providers/app-provider";
import { getCurrentUser } from "@/lib/auth/session";
import { getUserFavoriteIds } from "@/lib/db/user-repo";
import { getSiteUrl } from "@/lib/env";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  weight: ["400", "600"],
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});

const cedarville = Cedarville_Cursive({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-cursive",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "AiFORALL — Discover AI. Unlock Possibilities.",
    template: "%s | AiFORALL",
  },
  description:
    "Discover the Best AI Tools for Everything. Find the right AI tools for your work, creativity, business and everyday tasks.",
  openGraph: {
    type: "website",
    siteName: "AiFORALL",
    title: "AiFORALL — Discover AI. Unlock Possibilities.",
    description:
      "Find the right AI tools for your work, creativity, business and everyday tasks.",
  },
  twitter: {
    card: "summary_large_image",
    title: "AiFORALL — Discover AI. Unlock Possibilities.",
    description:
      "Find the right AI tools for your work, creativity, business and everyday tasks.",
  },
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  const favoriteIds = user ? await getUserFavoriteIds(user.id) : [];

  return (
    <html
      lang="en"
      className={`light ${inter.variable} ${geist.variable} ${geistMono.variable} ${sourceSerif.variable} ${cedarville.variable} antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-[var(--bg)] text-[var(--text)] font-sans">
        <AppProvider initialUser={user} initialFavoriteIds={favoriteIds}>
          <AppShell>{children}</AppShell>
        </AppProvider>
      </body>
    </html>
  );
}
