import type { Metadata } from "next";
import { NewsletterSection } from "@/components/home/newsletter-section";

export const metadata: Metadata = {
  title: "Newsletter",
  description:
    "Subscribe to the AiFORALL weekly newsletter for newly launched AI tools and task guides.",
  alternates: { canonical: "/newsletter" },
};

export default function NewsletterPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-[var(--text)]">
          The AiFORALL Weekly Digest
        </h1>
        <p className="text-sm sm:text-base text-[var(--muted)]">
          One concise email per week covering newly verified AI tools, open-source
          releases, and practical workflows.
        </p>
      </div>
      <NewsletterSection />
    </div>
  );
}
