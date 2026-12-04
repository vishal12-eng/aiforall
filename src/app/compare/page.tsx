"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ExternalLink, GitCompare, Trash2 } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { ToolLogo } from "@/components/tools/tool-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Tool } from "@/types/database";

export default function ComparePage() {
  const { compareSlugs, toggleCompare, clearCompare } = useApp();
  const [tools, setTools] = useState<Tool[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      if (compareSlugs.length === 0) {
        setTools([]);
        setLoading(false);
        return;
      }
      const loaded = await Promise.all(
        compareSlugs.map(async (slug) => {
          const res = await fetch(`/api/tools/${slug}`);
          if (!res.ok) return null;
          const data = await res.json();
          return data.tool as Tool;
        })
      );
      if (active) {
        setTools(loaded.filter(Boolean) as Tool[]);
        setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [compareSlugs]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text)] flex items-center gap-2">
            <GitCompare className="h-6 w-6 text-[#24C8B5]" />
            Compare AI Tools
          </h1>
          <p className="text-sm text-[var(--muted)] mt-1">
            Side-by-side comparison of features, pricing models, and platforms.
          </p>
        </div>
        {tools.length > 0 && (
          <Button variant="outline" size="sm" onClick={clearCompare}>
            <Trash2 className="h-4 w-4" /> Clear Comparison
          </Button>
        )}
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl border border-[var(--border)] bg-[var(--surface)] animate-pulse" />
      ) : tools.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-12 text-center space-y-4">
          <p className="text-base font-medium text-[var(--text)]">
            No tools selected for comparison yet.
          </p>
          <p className="text-sm text-[var(--muted)]">
            Click the Compare icon on any AI tool card or tool page to compare
            up to 3 tools side-by-side.
          </p>
          <Link href="/discover">
            <Button>Browse AI Tools</Button>
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-[var(--border)]">
                <th className="p-4 text-xs font-semibold uppercase tracking-wider text-[var(--muted)] w-44">
                  Attribute
                </th>
                {tools.map((tool) => (
                  <th key={tool.id} className="p-4 align-top">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/tools/${tool.slug}`}
                        className="flex items-center gap-3 group"
                      >
                        <ToolLogo
                          name={tool.name}
                          logoUrl={tool.logo_url}
                          logoStatus={tool.logo_status}
                          altText={tool.logo_alt_text}
                        />
                        <div>
                          <div className="font-semibold text-[var(--text)] group-hover:text-[#7657FF]">
                            {tool.name}
                          </div>
                          <div className="text-xs text-[var(--muted)]">
                            {tool.category_name}
                          </div>
                        </div>
                      </Link>
                      <button
                        type="button"
                        onClick={() => toggleCompare(tool.slug)}
                        className="text-xs text-[var(--muted)] hover:text-red-400 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)] text-sm">
              <tr>
                <td className="p-4 font-medium text-[var(--muted)]">Pricing</td>
                {tools.map((tool) => (
                  <td key={tool.id} className="p-4">
                    <Badge variant="primary">{tool.pricing_model}</Badge>
                    <p className="text-xs text-[var(--muted)] mt-1">
                      {tool.pricing_details}
                    </p>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-medium text-[var(--muted)]">
                  Platforms
                </td>
                {tools.map((tool) => (
                  <td key={tool.id} className="p-4">
                    <div className="flex flex-wrap gap-1.5">
                      {tool.platforms.map((p) => (
                        <Badge key={p}>{p}</Badge>
                      ))}
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-medium text-[var(--muted)]">
                  Key Features
                </td>
                {tools.map((tool) => (
                  <td key={tool.id} className="p-4 align-top">
                    <ul className="space-y-1.5 text-xs text-[var(--text)]">
                      {tool.features.map((f) => (
                        <li key={f} className="flex items-start gap-1.5">
                          <Check className="h-3.5 w-3.5 text-[#24C8B5] shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-medium text-[var(--muted)]">
                  Official Link
                </td>
                {tools.map((tool) => (
                  <td key={tool.id} className="p-4">
                    <a
                      href={tool.website_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button size="sm" variant="outline">
                        Visit <ExternalLink className="h-3.5 w-3.5" />
                      </Button>
                    </a>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
