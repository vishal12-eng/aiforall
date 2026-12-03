"use client";

import React, { useState } from "react";
import { Mail, Sparkles } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function NewsletterSection() {
  const { toast } = useApp();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Subscription failed");
      toast(data.message, "success");
      setEmail("");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Subscription failed", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-10">
      <div className="max-w-2xl mx-auto text-center space-y-4">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#24C8B5]/30 bg-[#24C8B5]/10 px-3 py-1 text-xs font-medium text-[#24C8B5]">
          <Sparkles className="h-3.5 w-3.5" />
          Weekly AI Intelligence Briefing
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold text-[var(--text)]">
          Stay ahead of every breakthrough AI launch
        </h2>
        <p className="text-sm sm:text-base text-[var(--muted)]">
          Get curated newly launched tools, verified free tiers, and practical
          task workflows delivered weekly.
        </p>
        <form
          onSubmit={handleSubmit}
          className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto pt-2"
        >
          <div className="relative flex-1">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--muted)]" />
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
              aria-label="Subscribe to AiFORALL newsletter"
              className="pl-10"
            />
          </div>
          <Button type="submit" disabled={loading} className="shrink-0">
            {loading ? "Subscribing..." : "Subscribe Free"}
          </Button>
        </form>
      </div>
    </section>
  );
}
