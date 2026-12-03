"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AiForAllLogo } from "@/components/brand/logo";
import { useApp } from "@/components/providers/app-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function Footer() {
  const { toast } = useApp();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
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
      toast(
        err instanceof Error ? err.message : "Could not subscribe.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <footer className="border-t border-[var(--border)] bg-[var(--surface)]/60 mt-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3">
            <AiForAllLogo showTagline />
            <p className="text-sm text-[var(--muted)] leading-relaxed">
              Helping teams, creators, developers, and students find verified AI
              tools mapped to real-world tasks.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[var(--text)] mb-3">
              Directory
            </h3>
            <ul className="space-y-2 text-sm text-[var(--muted)]">
              <li>
                <Link href="/tools" className="hover:text-[var(--text)]">
                  Explore All Tools
                </Link>
              </li>
              <li>
                <Link href="/tasks" className="hover:text-[var(--text)]">
                  Explore by Task
                </Link>
              </li>
              <li>
                <Link href="/categories" className="hover:text-[var(--text)]">
                  All Categories
                </Link>
              </li>
              <li>
                <Link href="/recently-added" className="hover:text-[var(--text)]">
                  Recently Added
                </Link>
              </li>
              <li>
                <Link href="/free-tools" className="hover:text-[var(--text)]">
                  Free AI Tools
                </Link>
              </li>
              <li>
                <Link href="/compare" className="hover:text-[var(--text)]">
                  Compare Tools
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[var(--text)] mb-3">
              Platform
            </h3>
            <ul className="space-y-2 text-sm text-[var(--muted)]">
              <li>
                <Link href="/submit-tool" className="hover:text-[var(--text)]">
                  Submit AI Tool
                </Link>
              </li>
              <li>
                <Link href="/favorites" className="hover:text-[var(--text)]">
                  Saved Favorites
                </Link>
              </li>
              <li>
                <Link href="/requests" className="hover:text-[var(--text)]">
                  AI Requests
                </Link>
              </li>
              <li>
                <Link href="/advertise" className="hover:text-[var(--text)]">
                  Advertise & Sponsor
                </Link>
              </li>
              <li>
                <Link href="/community" className="hover:text-[var(--text)]">
                  AI News & Guides
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[var(--text)]">
                  Contact Us
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[var(--text)] mb-3">
              Weekly AI Digest
            </h3>
            <p className="text-xs text-[var(--muted)] mb-3">
              Curated newly launched tools and practical task guides. Zero spam.
            </p>
            <form onSubmit={handleSubscribe} className="flex gap-2">
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                aria-label="Newsletter email"
              />
              <Button type="submit" size="md" disabled={loading}>
                {loading ? "..." : "Join"}
              </Button>
            </form>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[var(--border)] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--muted)]">
          <p>
            © {new Date().getFullYear()} AiFORALL. Discover AI. Unlock
            Possibilities.
          </p>
          <div className="flex items-center gap-4">
            <Link href="/sitemap.xml" className="hover:text-[var(--text)]">
              Sitemap
            </Link>
            <Link href="/robots.txt" className="hover:text-[var(--text)]">
              Robots
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
