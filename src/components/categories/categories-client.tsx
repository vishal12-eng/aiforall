"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { CategoryIcon } from "@/components/icons/category-icon";
import { Input } from "@/components/ui/input";
import type { Category } from "@/types/database";

export function CategoriesClient({ categories }: { categories: Category[] }) {
  const [q, setQ] = useState("");
  const filtered = q.trim()
    ? categories.filter(
        (c) =>
          c.name.toLowerCase().includes(q.trim().toLowerCase()) ||
          c.description.toLowerCase().includes(q.trim().toLowerCase())
      )
    : categories;

  return (
    <div className="space-y-6">
      <div className="relative max-w-md">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--muted)]" />
        <Input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={`Search ${categories.length} categories...`}
          aria-label="Search categories"
          className="pl-10"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((cat) => (
          <Link
            key={cat.id}
            href={`/categories/${cat.slug}`}
            className="group rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 hover:border-[#7957FF]/60 transition-colors flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between gap-3 mb-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#7957FF]/12 text-[#A78BFA] border border-[#7957FF]/25">
                  <CategoryIcon name={cat.icon} className="h-5 w-5" />
                </div>
                <span className="text-xs font-mono text-[var(--muted)] rounded-md border border-[var(--border)] px-2 py-0.5">
                  {cat.tool_count ?? 0} tools
                </span>
              </div>
              <h2 className="text-base font-semibold text-[var(--text)] group-hover:text-[#7957FF] transition-colors">
                {cat.name}
              </h2>
              <p className="text-sm text-[var(--muted)] mt-1.5 leading-relaxed">
                {cat.description}
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-[var(--border)]/60 flex items-center justify-between text-xs font-medium text-[#7957FF]">
              <span>Explore {cat.name}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
