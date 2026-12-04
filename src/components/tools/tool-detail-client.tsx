"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bookmark,
  Calendar,
  Check,
  CheckCircle2,
  ExternalLink,
  FolderPlus,
  GitCompare,
  Layers,
  Share2,
  Star,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { ToolLogo } from "@/components/tools/tool-logo";
import { ToolCard } from "@/components/tools/tool-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select, Textarea } from "@/components/ui/input";
import { cn, formatDate } from "@/lib/utils";
import type { Collection, Review, Tool } from "@/types/database";

export function ToolDetailClient({
  tool,
  initialReviews,
  alternatives,
  relatedTools,
}: {
  tool: Tool;
  initialReviews: Review[];
  alternatives: Tool[];
  relatedTools: Tool[];
}) {
  const {
    user,
    favoriteIds,
    toggleFavorite,
    compareSlugs,
    toggleCompare,
    toast,
  } = useApp();

  const [reviews, setReviews] = useState<Review[]>(initialReviews);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("Outdated pricing or info");
  const [reportDetails, setReportDetails] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);

  const [collectionOpen, setCollectionOpen] = useState(false);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [newCollectionName, setNewCollectionName] = useState("");

  const isSaved = favoriteIds.has(tool.id);
  const isCompared = compareSlugs.includes(tool.slug);

  useEffect(() => {
    fetch("/api/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tool_id: tool.id, event_type: "tool_view" }),
    }).catch(() => {});
  }, [tool.id]);

  const handleVisit = () => {
    fetch("/api/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tool_id: tool.id, event_type: "outbound_click" }),
    }).catch(() => {});
  };

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${tool.name} on AiFORALL`, url });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(url);
    toast("Tool link copied to clipboard!", "success");
  };

  const openCollectionsModal = async () => {
    if (!user) {
      toast("Sign in to organize tools into collections.", "info");
      return;
    }
    setCollectionOpen(true);
    const res = await fetch("/api/collections");
    if (res.ok) {
      const data = await res.json();
      setCollections(data.collections ?? []);
    }
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCollectionName.trim()) return;
    const res = await fetch("/api/collections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newCollectionName.trim() }),
    });
    if (res.ok) {
      const data = await res.json();
      setCollections((prev) => [data.collection, ...prev]);
      setNewCollectionName("");
      toast("Collection created", "success");
    }
  };

  const handleToggleCollectionTool = async (collectionId: string) => {
    const res = await fetch("/api/collections", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ collection_id: collectionId, tool_id: tool.id }),
    });
    if (res.ok) {
      const data = await res.json();
      toast(
        data.added ? "Added to collection" : "Removed from collection",
        "success"
      );
      const listRes = await fetch("/api/collections");
      if (listRes.ok) {
        const listData = await listRes.json();
        setCollections(listData.collections ?? []);
      }
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast("Please sign in to submit a review.", "info");
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tool_id: tool.id, rating, comment }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to post review");
      setReviews((prev) => [
        data.review,
        ...prev.filter((r) => r.user_id !== user.id),
      ]);
      setComment("");
      toast("Review published!", "success");
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Could not save review",
        "error"
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReport(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool_id: tool.id,
          reason: reportReason,
          details: reportDetails,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to submit report");
      }
      toast("Report submitted for moderation review.", "success");
      setReportOpen(false);
      setReportDetails("");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Report failed", "error");
    } finally {
      setSubmittingReport(false);
    }
  };

  const avgRating =
    reviews.length > 0
      ? (
          reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
        ).toFixed(1)
      : null;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-12">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="text-xs text-[var(--muted)]">
        <Link href="/" className="hover:text-[var(--text)]">
          Home
        </Link>{" "}
        /{" "}
        {tool.category_name && (
          <>
            <Link
              href={`/categories/${tool.category_slug}`}
              className="hover:text-[var(--text)]"
            >
              {tool.category_name}
            </Link>{" "}
            /{" "}
          </>
        )}
        <span className="text-[var(--text)]">{tool.name}</span>
      </nav>

      {/* Main Header Card */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="flex items-start gap-4 sm:gap-5">
            <ToolLogo
              name={tool.name}
              logoUrl={tool.logo_url}
              logoStatus={tool.logo_status}
              altText={tool.logo_alt_text}
              size="lg"
              priority
            />
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text)]">
                  {tool.name}
                </h1>
                {tool.is_verified && (
                  <Badge variant="accent">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Verified
                  </Badge>
                )}
                {user?.role === "admin" && (
                  <Badge
                    variant={
                      tool.logo_status === "verified"
                        ? "success"
                        : tool.logo_status === "broken"
                          ? "danger"
                          : "muted"
                    }
                    title={
                      tool.logo_source_url
                        ? `Source: ${tool.logo_source_url}`
                        : "Admin logo verification status"
                    }
                  >
                    Logo: {tool.logo_status}
                  </Badge>
                )}
                {tool.is_sponsored && (
                  <Badge variant="warning">Sponsored</Badge>
                )}
                {tool.is_editors_choice && (
                  <Badge variant="primary">Editor&apos;s Choice</Badge>
                )}
              </div>

              <p className="text-base text-[var(--muted)] max-w-2xl">
                {tool.short_description}
              </p>

              <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--muted)] pt-1">
                {tool.category_name && (
                  <Link
                    href={`/categories/${tool.category_slug}`}
                    className="font-medium text-[#A491FF] hover:underline"
                  >
                    {tool.category_name}
                  </Link>
                )}
                <span>·</span>
                <Badge variant="default">{tool.pricing_model}</Badge>
                {avgRating && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 text-[var(--text)] font-medium">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {avgRating} ({reviews.length} reviews)
                    </span>
                  </>
                )}
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  Verified {formatDate(tool.last_verified_at || tool.updated_at)}
                </span>
              </div>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={tool.website_url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleVisit}
            >
              <Button size="lg">
                Visit Website
                <ExternalLink className="h-4 w-4" />
              </Button>
            </a>
            <Button
              type="button"
              variant={isSaved ? "primary" as never : "outline"}
              onClick={() => toggleFavorite(tool.id)}
              className={cn(
                isSaved && "border-[#7657FF] bg-[#7657FF]/15 text-[#A491FF]"
              )}
            >
              <Bookmark className={cn("h-4 w-4", isSaved && "fill-current")} />
              {isSaved ? "Saved" : "Save Tool"}
            </Button>
            <Button type="button" variant="outline" onClick={openCollectionsModal}>
              <FolderPlus className="h-4 w-4" />
              Collection
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => toggleCompare(tool.slug)}
              className={cn(
                isCompared && "border-[#24C8B5] bg-[#24C8B5]/15 text-[#24C8B5]"
              )}
            >
              <GitCompare className="h-4 w-4" />
              {isCompared ? "In Compare" : "Compare"}
            </Button>
            <Button type="button" variant="ghost" size="icon" onClick={handleShare} aria-label="Share tool">
              <Share2 className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setReportOpen(true)}
              aria-label="Report tool"
            >
              <AlertTriangle className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </section>

      {/* Detailed Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-8">
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-3">
            <h2 className="text-lg font-semibold text-[var(--text)]">
              Detailed Overview
            </h2>
            <p className="text-sm sm:text-base text-[var(--muted)] leading-relaxed whitespace-pre-line">
              {tool.description}
            </p>
          </section>

          {tool.features.length > 0 && (
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
              <h2 className="text-lg font-semibold text-[var(--text)]">
                Key Features
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {tool.features.map((feat) => (
                  <div
                    key={feat}
                    className="flex items-start gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]/50 p-3 text-sm text-[var(--text)]"
                  >
                    <Check className="h-4 w-4 text-[#24C8B5] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {(tool.pros.length > 0 || tool.limitations.length > 0) && (
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-3">
                <h3 className="text-base font-semibold text-emerald-400 flex items-center gap-2">
                  <ThumbsUp className="h-4 w-4" /> Strengths & Pros
                </h3>
                <ul className="space-y-2 text-sm text-[var(--muted)]">
                  {tool.pros.map((p) => (
                    <li key={p} className="flex items-start gap-2">
                      <span className="text-emerald-400">•</span>
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-3">
                <h3 className="text-base font-semibold text-amber-400 flex items-center gap-2">
                  <ThumbsDown className="h-4 w-4" /> Limitations
                </h3>
                <ul className="space-y-2 text-sm text-[var(--muted)]">
                  {tool.limitations.map((l) => (
                    <li key={l} className="flex items-start gap-2">
                      <span className="text-amber-400">•</span>
                      <span>{l}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {tool.screenshots.length > 0 && (
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
              <h2 className="text-lg font-semibold text-[var(--text)]">
                Screenshots
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {tool.screenshots.map((src, i) => (
                  <img
                    key={src}
                    src={src}
                    alt={`${tool.name} screenshot ${i + 1}`}
                    className="rounded-xl border border-[var(--border)] w-full object-cover"
                  />
                ))}
              </div>
            </section>
          )}

          {/* Reviews Section */}
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-[var(--text)]">
                  Community Reviews ({reviews.length})
                </h2>
                <p className="text-xs text-[var(--muted)]">
                  Verified feedback from real AiFORALL users.
                </p>
              </div>
              {avgRating && (
                <div className="flex items-center gap-1.5 text-lg font-bold text-[var(--text)]">
                  <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
                  {avgRating} / 5
                </div>
              )}
            </div>

            {/* Write Review Form */}
            <form
              onSubmit={handleReviewSubmit}
              className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/50 p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-[var(--text)]">
                  Write a Review
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`Rate ${star} stars`}
                      className="p-0.5 cursor-pointer"
                    >
                      <Star
                        className={cn(
                          "h-5 w-5",
                          star <= rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-[var(--muted)]"
                        )}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <Textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={
                  user
                    ? `Share your honest experience using ${tool.name}...`
                    : "Sign in to post a review..."
                }
                required
              />
              <div className="flex justify-end">
                {user ? (
                  <Button type="submit" size="sm" disabled={submittingReview}>
                    {submittingReview ? "Posting..." : "Publish Review"}
                  </Button>
                ) : (
                  <Link href={`/login?next=/tools/${tool.slug}`}>
                    <Button type="button" size="sm" variant="outline">
                      Sign in to Review
                    </Button>
                  </Link>
                )}
              </div>
            </form>

            {reviews.length === 0 ? (
              <p className="text-sm text-[var(--muted)] text-center py-4">
                No reviews yet. Be the first to share your experience with{" "}
                {tool.name}.
              </p>
            ) : (
              <div className="space-y-3">
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-xl border border-[var(--border)] p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-[var(--text)]">
                        {rev.user_name}
                      </span>
                      <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                        <span className="inline-flex items-center gap-0.5 text-amber-400 font-semibold">
                          <Star className="h-3.5 w-3.5 fill-current" />
                          {rev.rating}
                        </span>
                        <span>·</span>
                        <span>{formatDate(rev.created_at)}</span>
                      </div>
                    </div>
                    <p className="text-sm text-[var(--muted)] leading-relaxed">
                      {rev.comment}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Metadata Sidebar */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[var(--text)]">
              Pricing & Specifications
            </h3>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="primary">{tool.pricing_model}</Badge>
                {tool.starting_price && (
                  <Badge variant="default">{tool.starting_price}</Badge>
                )}
                {tool.has_api && <Badge variant="accent">API Available</Badge>}
                {tool.is_open_source && (
                  <Badge variant="success">Open Source</Badge>
                )}
              </div>
              {tool.pricing_details && (
                <p className="text-xs text-[var(--muted)] leading-relaxed">
                  {tool.pricing_details}
                </p>
              )}
              {(tool.company_name || tool.launch_date) && (
                <div className="text-xs text-[var(--muted)] space-y-1 pt-1">
                  {tool.company_name && (
                    <div>
                      Maker:{" "}
                      <span className="text-[var(--text)] font-medium">
                        {tool.company_name}
                      </span>
                    </div>
                  )}
                  {tool.launch_date && (
                    <div>
                      Launched:{" "}
                      <span className="text-[var(--text)]">
                        {formatDate(tool.launch_date)}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {tool.platforms.length > 0 && (
              <div className="pt-3 border-t border-[var(--border)] space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                  Supported Platforms
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {tool.platforms.map((p) => (
                    <Badge key={p} variant="default">
                      {p}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {tool.use_cases.length > 0 && (
              <div className="pt-3 border-t border-[var(--border)] space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                  Best Use Cases
                </h4>
                <ul className="space-y-1.5 text-xs text-[var(--muted)]">
                  {tool.use_cases.map((u) => (
                    <li key={u} className="flex items-center gap-2">
                      <Layers className="h-3.5 w-3.5 text-[#24C8B5]" />
                      <span>{u}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {tool.tags.length > 0 && (
              <div className="pt-3 border-t border-[var(--border)] space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                  Tags
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {tool.tags.map((tag) => (
                    <Link
                      key={tag}
                      href={`/discover?q=${encodeURIComponent(tag)}`}
                      className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-xs text-[var(--muted)] hover:text-[var(--text)]"
                    >
                      #{tag}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Alternatives & Related Tools */}
      {alternatives.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-bold text-[var(--text)]">
              Top Alternatives to {tool.name}
            </h2>
            <Link
              href={`/alternatives/${tool.slug}`}
              className="text-sm font-medium text-[#7957FF] hover:underline"
            >
              View all alternatives →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {alternatives.slice(0, 4).map((alt) => (
              <ToolCard key={alt.id} tool={alt} />
            ))}
          </div>
        </section>
      )}

      {relatedTools.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-[var(--text)]">
            Related AI Tools
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {relatedTools.map((rel) => (
              <ToolCard key={rel.id} tool={rel} />
            ))}
          </div>
        </section>
      )}

      {/* Report Modal */}
      <Dialog
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title={`Report ${tool.name}`}
        description="Help us keep AiFORALL accurate and trustworthy."
      >
        <form onSubmit={handleReportSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--muted)] mb-1">
              Reason
            </label>
            <Select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
            >
              <option value="Outdated pricing or info">
                Outdated pricing or info
              </option>
              <option value="Broken website link">Broken website link</option>
              <option value="Duplicate listing">Duplicate listing</option>
              <option value="Spam or misleading claims">
                Spam or misleading claims
              </option>
            </Select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--muted)] mb-1">
              Details
            </label>
            <Textarea
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Explain what needs updating..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setReportOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submittingReport}>
              {submittingReport ? "Submitting..." : "Submit Report"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Add to Collection Modal */}
      <Dialog
        open={collectionOpen}
        onClose={() => setCollectionOpen(false)}
        title={`Save ${tool.name} to Collection`}
      >
        <div className="space-y-4">
          <form onSubmit={handleCreateCollection} className="flex gap-2">
            <Input
              value={newCollectionName}
              onChange={(e) => setNewCollectionName(e.target.value)}
              placeholder="New collection name..."
            />
            <Button type="submit" size="sm">
              Create
            </Button>
          </form>

          {collections.length === 0 ? (
            <p className="text-xs text-[var(--muted)] py-2">
              Create your first collection above to organize tools.
            </p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {collections.map((col) => {
                const inCol = col.tools?.some((t) => t.id === tool.id);
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => handleToggleCollectionTool(col.id)}
                    className="flex w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm hover:border-[#7657FF] cursor-pointer"
                  >
                    <span className="font-medium text-[var(--text)]">
                      {col.name}
                    </span>
                    <Badge variant={inCol ? "accent" : "default"}>
                      {inCol ? "Added" : "Add"}
                    </Badge>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </Dialog>
    </div>
  );
}
