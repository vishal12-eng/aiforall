"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, PlusCircle, Sparkles } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { Category } from "@/types/database";

const PLATFORMS = [
  "Web App",
  "Desktop",
  "Android",
  "iOS",
  "Chrome Extension",
  "API",
];

export function SubmitToolForm({ categories }: { categories: Category[] }) {
  const { user, toast } = useApp();

  const [toolName, setToolName] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id || "");
  const [pricingModel, setPricingModel] = useState("Freemium");
  const [featuresText, setFeaturesText] = useState("");
  const [platforms, setPlatforms] = useState<string[]>(["Web App"]);
  const [tagsText, setTagsText] = useState("");
  const [email, setEmail] = useState(user?.email || "");
  const [packageTier, setPackageTier] = useState<
    "standard" | "featured" | "sponsored"
  >("standard");
  const [submitting, setSubmitting] = useState(false);
  const [submittedTool, setSubmittedTool] = useState<string | null>(null);

  const togglePlatform = (p: string) => {
    setPlatforms((prev) =>
      prev.includes(p) ? prev.filter((item) => item !== p) : [...prev, p]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool_name: toolName,
          website_url: websiteUrl,
          logo_url: logoUrl,
          description,
          category_id: categoryId,
          pricing_model: pricingModel,
          features: featuresText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          platforms: platforms.length > 0 ? platforms : ["Web App"],
          tags: tagsText
            .split(",")
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean),
          submitter_email: email,
          package_tier: packageTier,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Submission failed");

      setSubmittedTool(toolName);
      toast("Tool submitted for moderation!", "success");
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Could not submit tool",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedTool) {
    return (
      <div className="rounded-2xl border border-[#24C8B5]/40 bg-[var(--surface)] p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#24C8B5]/15 text-[#24C8B5]">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-bold text-[var(--text)]">
          Submission Received for {submittedTool}
        </h2>
        <p className="text-sm text-[var(--muted)] max-w-md mx-auto">
          Our editorial team will verify the official URL, pricing, and category
          before publishing it to the AiFORALL directory.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setSubmittedTool(null);
              setToolName("");
              setWebsiteUrl("");
              setDescription("");
            }}
          >
            Submit Another Tool
          </Button>
          <Link href="/discover">
            <Button>Explore Directory</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 space-y-6"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label className="block text-xs font-medium text-[var(--text)] mb-1.5">
            AI Tool Name *
          </label>
          <Input
            required
            value={toolName}
            onChange={(e) => setToolName(e.target.value)}
            placeholder="e.g., SynthFlow Studio"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text)] mb-1.5">
            Official Website URL *
          </label>
          <Input
            type="url"
            required
            value={websiteUrl}
            onChange={(e) => setWebsiteUrl(e.target.value)}
            placeholder="https://example.com"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text)] mb-1.5">
            Category *
          </label>
          <Select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text)] mb-1.5">
            Pricing Model *
          </label>
          <Select
            value={pricingModel}
            onChange={(e) => setPricingModel(e.target.value)}
          >
            <option value="Free">Free</option>
            <option value="Freemium">Freemium</option>
            <option value="Paid">Paid</option>
            <option value="Free Trial">Free Trial</option>
            <option value="Open Source">Open Source</option>
          </Select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text)] mb-1.5">
            Logo URL (optional)
          </label>
          <Input
            type="url"
            value={logoUrl}
            onChange={(e) => setLogoUrl(e.target.value)}
            placeholder="https://example.com/logo.png"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text)] mb-1.5">
            Submitter Email *
          </label>
          <Input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="founder@example.com"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--text)] mb-1.5">
          Detailed Description *
        </label>
        <Textarea
          required
          minLength={20}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Explain what this AI tool does, who it is built for, and what tasks it solves (min 20 characters)..."
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label className="block text-xs font-medium text-[var(--text)] mb-1.5">
            Key Features (comma-separated)
          </label>
          <Input
            value={featuresText}
            onChange={(e) => setFeaturesText(e.target.value)}
            placeholder="API access, Real-time sync, Export PDF"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[var(--text)] mb-1.5">
            Tags (comma-separated)
          </label>
          <Input
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            placeholder="video, automation, productivity"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--text)] mb-2">
          Supported Platforms
        </label>
        <div className="flex flex-wrap gap-2">
          {PLATFORMS.map((p) => {
            const active = platforms.includes(p);
            return (
              <button
                key={p}
                type="button"
                onClick={() => togglePlatform(p)}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "border-[#7657FF] bg-[#7657FF]/15 text-[#A491FF]"
                    : "border-[var(--border)] bg-[var(--bg)] text-[var(--muted)]"
                )}
              >
                {p}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--text)] mb-2">
          Listing Option
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            {
              id: "standard" as const,
              title: "Standard Review",
              desc: "Free editorial review queue",
              badge: "Free",
            },
            {
              id: "featured" as const,
              title: "Featured Package",
              desc: "Priority review & Featured tag",
              badge: "Inquiry",
            },
            {
              id: "sponsored" as const,
              title: "Sponsored Placement",
              desc: "Clearly labeled category spotlight",
              badge: "Inquiry",
            },
          ].map((pkg) => (
            <button
              key={pkg.id}
              type="button"
              onClick={() => setPackageTier(pkg.id)}
              className={cn(
                "rounded-xl border p-3.5 text-left transition-colors cursor-pointer",
                packageTier === pkg.id
                  ? "border-[#7657FF] bg-[#7657FF]/10"
                  : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--muted)]"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[var(--text)]">
                  {pkg.title}
                </span>
                <Badge variant={pkg.id === "standard" ? "accent" : "primary"}>
                  {pkg.badge}
                </Badge>
              </div>
              <p className="text-xs text-[var(--muted)] mt-1">{pkg.desc}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
        <span className="text-xs text-[var(--muted)] flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-[#24C8B5]" />
          Duplicate URLs are automatically checked before review.
        </span>
        <Button type="submit" size="lg" disabled={submitting}>
          <PlusCircle className="h-4 w-4" />
          {submitting ? "Submitting..." : "Submit AI Tool"}
        </Button>
      </div>
    </form>
  );
}
