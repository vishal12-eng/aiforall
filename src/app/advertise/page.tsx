import type { Metadata } from "next";
import Link from "next/link";
import { Check, Megaphone, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Advertise & Sponsor",
  description:
    "Reach founders, developers, marketers, and AI adopters on AiFORALL with transparent sponsored placements.",
  alternates: { canonical: "/advertise" },
};

const PACKAGES = [
  {
    name: "Featured Listing",
    badge: "Directory Spotlight",
    description:
      "Highlight your verified AI tool in the Homepage Featured grid and category headers.",
    points: [
      "Clearly labeled Featured badge",
      "Homepage Featured Tools placement",
      "Priority editorial verification",
    ],
  },
  {
    name: "Sponsored Category Slot",
    badge: "High Intent",
    description:
      "Reach users actively filtering tools in your exact AI category without distorting organic rankings.",
    points: [
      "Transparent Sponsored disclosure label",
      "Category & discovery banner visibility",
      "Click & engagement analytics report",
    ],
  },
  {
    name: "Newsletter Sponsorship",
    badge: "Weekly Digest",
    description:
      "Feature your AI product launch or guide in the AiFORALL weekly intelligence briefing.",
    points: [
      "Dedicated editorial blurb + CTA",
      "Disclosed partner attribution",
      "Direct landing page tracking",
    ],
  },
];

export default function AdvertisePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div className="max-w-3xl space-y-3">
        <Badge variant="primary">
          <Megaphone className="h-3.5 w-3.5" />
          Partner & Sponsorships
        </Badge>
        <h1 className="text-3xl sm:text-4xl font-bold text-[var(--text)]">
          Promote Your AI Tool Transparently on AiFORALL
        </h1>
        <p className="text-base text-[var(--muted)]">
          Every sponsored and featured placement is clearly labeled. Organic
          search, ratings, and task rankings are never secretly manipulated.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {PACKAGES.map((pkg) => (
          <div
            key={pkg.name}
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 flex flex-col justify-between space-y-6"
          >
            <div className="space-y-3">
              <Badge variant="accent">{pkg.badge}</Badge>
              <h2 className="text-xl font-bold text-[var(--text)]">
                {pkg.name}
              </h2>
              <p className="text-sm text-[var(--muted)] leading-relaxed">
                {pkg.description}
              </p>
              <ul className="space-y-2 pt-2 text-sm text-[var(--text)]">
                {pkg.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2">
                    <Check className="h-4 w-4 text-[#24C8B5] shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Link href="/submit-ai">
              <Button className="w-full">Request Placement</Button>
            </Link>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-[#24C8B5] shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-[var(--text)]">
              Billing & Payment Webhooks Policy
            </h3>
            <p className="text-xs text-[var(--muted)] mt-1">
              Self-serve Stripe checkout and automated invoicing activate once
              payment gateway credentials are configured in production. Contact
              our team to reserve a placement slot manually today.
            </p>
          </div>
        </div>
        <Link href="/contact" className="shrink-0">
          <Button variant="outline" size="sm">
            Contact Partnerships
          </Button>
        </Link>
      </div>
    </div>
  );
}
