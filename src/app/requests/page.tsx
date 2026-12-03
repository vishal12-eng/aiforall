"use client";

import React, { useEffect, useState } from "react";
import { ArrowUp, Lightbulb, Plus } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { formatDate } from "@/lib/utils";
import type { AIRequestItem, Category } from "@/types/database";

export default function AIRequestsPage() {
  const { toast } = useApp();
  const [requests, setRequests] = useState<AIRequestItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/requests").then((r) => r.json()),
      fetch("/api/categories").then((r) => r.json()),
    ])
      .then(([reqData, catData]) => {
        setRequests(reqData.requests ?? []);
        setCategories(catData.categories ?? []);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          category_id: categoryId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to post request");
      setRequests((prev) => [data.request, ...prev]);
      setTitle("");
      setDescription("");
      toast("AI Request posted!", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to submit", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpvote = async (id: string) => {
    const res = await fetch("/api/requests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      const data = await res.json();
      setRequests((prev) =>
        prev.map((r) => (r.id === id ? { ...r, upvotes: data.upvotes } : r))
      );
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text)] flex items-center gap-2">
          <Lightbulb className="h-6 w-6 text-[#24C8B5]" />
          AI Requests Board
        </h1>
        <p className="text-sm text-[var(--muted)] mt-1">
          Can&apos;t find an AI tool for your specific workflow? Request it here
          so builders and community members can recommend or build a solution.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4"
      >
        <h2 className="text-base font-semibold text-[var(--text)]">
          Post a New AI Request
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <Input
              required
              minLength={5}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What task do you want an AI tool to solve?"
            />
          </div>
          <Select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            <option value="">Select Category (optional)</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
        <Textarea
          required
          minLength={10}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe your ideal input, output, pricing preference, and workflow..."
        />
        <div className="flex justify-end">
          <Button type="submit" disabled={submitting}>
            <Plus className="h-4 w-4" />
            {submitting ? "Posting..." : "Submit Request"}
          </Button>
        </div>
      </form>

      <div className="space-y-3">
        {loading ? (
          <div className="h-32 rounded-2xl border border-[var(--border)] bg-[var(--surface)] animate-pulse" />
        ) : requests.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
            No community AI requests posted yet. Submit the first request above!
          </div>
        ) : (
          requests.map((req) => (
            <div
              key={req.id}
              className="flex items-start justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-[var(--text)]">
                    {req.title}
                  </h3>
                  {req.category_name && (
                    <Badge variant="primary">{req.category_name}</Badge>
                  )}
                  <Badge variant={req.status === "fulfilled" ? "accent" : "default"}>
                    {req.status}
                  </Badge>
                </div>
                <p className="text-sm text-[var(--muted)]">{req.description}</p>
                <p className="text-xs text-[var(--muted)]">
                  Requested by {req.user_name} · {formatDate(req.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleUpvote(req.id)}
                className="flex flex-col items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs font-mono text-[var(--text)] hover:border-[#7657FF] shrink-0 cursor-pointer"
              >
                <ArrowUp className="h-4 w-4 text-[#7657FF]" />
                <span>{req.upvotes}</span>
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
