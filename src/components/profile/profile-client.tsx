"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  FolderOpen,
  Plus,
  Send,
  Settings,
  Star,
  Trash2,
  User,
} from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { ToolCard } from "@/components/tools/tool-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { cn, formatDate } from "@/lib/utils";
import type {
  Category,
  Collection,
  Profile,
  Review,
  Submission,
  Tool,
} from "@/types/database";

type TabId = "saved" | "collections" | "submissions" | "reviews" | "settings";

export function ProfileClient({
  initialProfile,
  initialSavedTools,
  initialCollections,
  initialSubmissions,
  initialReviews,
  categories,
  initialTab = "saved",
}: {
  initialProfile: Profile;
  initialSavedTools: Tool[];
  initialCollections: Collection[];
  initialSubmissions: Submission[];
  initialReviews: Review[];
  categories: Category[];
  initialTab?: TabId;
}) {
  const { setUser, toast } = useApp();
  const [tab, setTab] = useState<TabId>(initialTab);
  const [collections, setCollections] =
    useState<Collection[]>(initialCollections);
  const [newColName, setNewColName] = useState("");
  const [newColDesc, setNewColDesc] = useState("");

  const [name, setName] = useState(initialProfile.name);
  const [bio, setBio] = useState(initialProfile.bio);
  const [avatarUrl, setAvatarUrl] = useState(initialProfile.avatar_url || "");
  const [followedCats, setFollowedCats] = useState<string[]>(
    initialProfile.followed_categories || []
  );
  const [savingProfile, setSavingProfile] = useState(false);

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim()) return;
    const res = await fetch("/api/collections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newColName.trim(),
        description: newColDesc.trim(),
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setCollections((prev) => [data.collection, ...prev]);
      setNewColName("");
      setNewColDesc("");
      toast("Collection created!", "success");
    } else {
      toast(data.error || "Could not create collection", "error");
    }
  };

  const handleDeleteCollection = async (id: string) => {
    const res = await fetch("/api/collections", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      setCollections((prev) => prev.filter((c) => c.id !== id));
      toast("Collection deleted", "info");
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          bio,
          avatar_url: avatarUrl.trim() || null,
          followed_categories: followedCats,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update profile");
      setUser(data.user);
      toast("Profile settings updated!", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Update failed", "error");
    } finally {
      setSavingProfile(false);
    }
  };

  const toggleFollowCategory = (slug: string) => {
    setFollowedCats((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  };

  const TABS: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    {
      id: "saved",
      label: `Saved Tools (${initialSavedTools.length})`,
      icon: <Bookmark className="h-4 w-4" />,
    },
    {
      id: "collections",
      label: `Collections (${collections.length})`,
      icon: <FolderOpen className="h-4 w-4" />,
    },
    {
      id: "submissions",
      label: `My Submissions (${initialSubmissions.length})`,
      icon: <Send className="h-4 w-4" />,
    },
    {
      id: "reviews",
      label: `My Reviews (${initialReviews.length})`,
      icon: <Star className="h-4 w-4" />,
    },
    {
      id: "settings",
      label: "Account Settings",
      icon: <Settings className="h-4 w-4" />,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Profile Summary */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={name}
              className="h-14 w-14 rounded-full object-cover border border-[var(--border)]"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#7657FF]/15 text-[#A491FF] border border-[#7657FF]/30">
              <User className="h-6 w-6" />
            </div>
          )}
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-[var(--text)]">{name}</h1>
              {initialProfile.role === "admin" && (
                <Badge variant="accent">Admin</Badge>
              )}
            </div>
            <p className="text-sm text-[var(--muted)]">{initialProfile.email}</p>
            {bio && <p className="text-xs text-[var(--muted)] mt-1">{bio}</p>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {initialProfile.role === "admin" && (
            <Link href="/admin">
              <Button variant="accent" size="sm">
                Open Admin Dashboard
              </Button>
            </Link>
          )}
          <Link href="/submit-ai">
            <Button variant="outline" size="sm">
              Submit AI Tool
            </Button>
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--border)] pb-3">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer",
              tab === t.id
                ? "bg-[#7657FF] text-white"
                : "text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-secondary)]"
            )}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Saved Tools Tab */}
      {tab === "saved" && (
        <div>
          {initialSavedTools.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center space-y-3">
              <p className="font-medium text-[var(--text)]">
                You haven&apos;t bookmarked any AI tools yet.
              </p>
              <Link href="/discover">
                <Button>Explore AI Tools</Button>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {initialSavedTools.map((tool) => (
                <ToolCard key={tool.id} tool={tool} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Collections Tab */}
      {tab === "collections" && (
        <div className="space-y-6">
          <form
            onSubmit={handleCreateCollection}
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-medium text-[var(--text)] mb-1">
                Collection Name
              </label>
              <Input
                required
                value={newColName}
                onChange={(e) => setNewColName(e.target.value)}
                placeholder="e.g., Content Creation Stack"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text)] mb-1">
                Description (optional)
              </label>
              <Input
                value={newColDesc}
                onChange={(e) => setNewColDesc(e.target.value)}
                placeholder="Tools for weekly video workflow"
              />
            </div>
            <Button type="submit">
              <Plus className="h-4 w-4" /> Create Collection
            </Button>
          </form>

          {collections.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
              No collections yet. Create one above to group tools by project!
            </div>
          ) : (
            <div className="space-y-4">
              {collections.map((col) => (
                <div
                  key={col.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="text-base font-semibold text-[var(--text)]">
                        {col.name}
                      </h3>
                      {col.description && (
                        <p className="text-xs text-[var(--muted)] mt-0.5">
                          {col.description}
                        </p>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteCollection(col.id)}
                    >
                      <Trash2 className="h-4 w-4 text-red-400" />
                    </Button>
                  </div>
                  {col.tools && col.tools.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {col.tools.map((t) => (
                        <ToolCard key={t.id} tool={t} />
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--muted)]">
                      No tools added to this collection yet. Use the Collection
                      button on any tool page to add one.
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Submissions Tab */}
      {tab === "submissions" && (
        <div className="space-y-3">
          {initialSubmissions.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center space-y-3">
              <p className="text-sm text-[var(--muted)]">
                You haven&apos;t submitted any AI tools yet.
              </p>
              <Link href="/submit-ai">
                <Button>Submit a Tool</Button>
              </Link>
            </div>
          ) : (
            initialSubmissions.map((sub) => (
              <div
                key={sub.id}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[var(--text)]">
                      {sub.tool_name}
                    </span>
                    <Badge
                      variant={
                        sub.status === "approved"
                          ? "success"
                          : sub.status === "rejected"
                            ? "danger"
                            : "warning"
                      }
                    >
                      {sub.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-[var(--muted)] mt-1">
                    {sub.website_url} · Submitted {formatDate(sub.created_at)}
                  </p>
                  {sub.admin_notes && (
                    <p className="text-xs text-[var(--text)] mt-1">
                      Admin note: {sub.admin_notes}
                    </p>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Reviews Tab */}
      {tab === "reviews" && (
        <div className="space-y-3">
          {initialReviews.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center text-sm text-[var(--muted)]">
              You haven&apos;t written any tool reviews yet.
            </div>
          ) : (
            initialReviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <Link
                    href={`/tools/${rev.tool_slug}`}
                    className="font-semibold text-[var(--text)] hover:text-[#7657FF]"
                  >
                    {rev.tool_name}
                  </Link>
                  <span className="text-xs text-amber-400 font-semibold">
                    ★ {rev.rating} / 5
                  </span>
                </div>
                <p className="text-sm text-[var(--muted)]">{rev.comment}</p>
              </div>
            ))
          )}
        </div>
      )}

      {/* Account Settings Tab */}
      {tab === "settings" && (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-5 max-w-2xl"
        >
          <div>
            <label className="block text-xs font-medium text-[var(--text)] mb-1.5">
              Display Name
            </label>
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text)] mb-1.5">
              Avatar Image URL (optional)
            </label>
            <Input
              type="url"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text)] mb-1.5">
              Bio
            </label>
            <Textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell the community what you build or explore with AI..."
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text)] mb-2">
              Followed Categories ({followedCats.length})
            </label>
            <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto p-2 rounded-xl border border-[var(--border)] bg-[var(--bg)]">
              {categories.map((c) => {
                const active = followedCats.includes(c.slug);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleFollowCategory(c.slug)}
                    className={cn(
                      "rounded-lg border px-2.5 py-1 text-xs cursor-pointer transition-colors",
                      active
                        ? "border-[#24C8B5] bg-[#24C8B5]/15 text-[#24C8B5]"
                        : "border-[var(--border)] text-[var(--muted)]"
                    )}
                  >
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>
          <Button type="submit" disabled={savingProfile}>
            {savingProfile ? "Saving..." : "Save Account Settings"}
          </Button>
        </form>
      )}
    </div>
  );
}
