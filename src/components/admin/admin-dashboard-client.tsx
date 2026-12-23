"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  Check,
  CheckCircle2,
  Edit3,
  Flag,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Megaphone,
  Plus,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { AdminLogosPanel } from "@/components/admin/admin-logos-panel";
import { ToolLogo } from "@/components/tools/tool-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select, Textarea } from "@/components/ui/input";
import { cn, formatDate } from "@/lib/utils";
import type {
  AdvertisementItem,
  Category,
  DailyUpdateItem,
  ImportLogItem,
  PricingModel,
  Profile,
  Report,
  Review,
  Submission,
  Tool,
  ToolStatus,
} from "@/types/database";

type AdminTab =
  | "overview"
  | "tools"
  | "logos"
  | "import"
  | "submissions"
  | "categories"
  | "users"
  | "moderation"
  | "marketing"
  | "analytics"
  | "settings";

export function AdminDashboardClient({
  initialTab = "overview",
  initialOverview,
  initialTools,
  initialToolsTotal,
  initialToolsTotalPages,
  initialCategories,
  initialSubmissions,
  initialUsers,
  initialReviews,
  initialReports,
  initialNewsletter,
  initialAds,
  initialAnalytics,
  initialSettings,
  initialAuditLogs,
  initialImportLogs = [],
  initialDailyUpdates = [],
}: {
  initialTab?: AdminTab;
  initialOverview: {
    totalTools: number;
    activeTools?: number;
    pendingVerificationTools?: number;
    verifiedLogos?: number;
    missingLogos?: number;
    brokenLogos?: number;
    unverifiedLogos?: number;
    duplicateCount?: number;
    totalCategories: number;
    totalUsers: number;
    pendingSubmissions: number;
    totalReviews: number;
    websiteVisits: number;
    toolClicks: number;
    newsletterSubscribers: number;
  };
  initialTools: Tool[];
  initialToolsTotal?: number;
  initialToolsTotalPages?: number;
  initialCategories: Category[];
  initialSubmissions: Submission[];
  initialUsers: Profile[];
  initialReviews: Review[];
  initialReports: Report[];
  initialNewsletter: Array<{
    id: string;
    email: string;
    status: string;
    created_at: string;
  }>;
  initialAds: AdvertisementItem[];
  initialAnalytics: {
    topSearches: Array<{ query: string; count: number }>;
    topOutboundTools: Array<{ name: string; slug: string; count: number }>;
  };
  initialSettings: Record<string, unknown>;
  initialAuditLogs: Array<{
    id: string;
    admin_id: string | null;
    action: string;
    target_type: string;
    target_id: string;
    created_at: string;
  }>;
  initialImportLogs?: ImportLogItem[];
  initialDailyUpdates?: DailyUpdateItem[];
}) {
  const { toast } = useApp();
  const [tab, setTab] = useState<AdminTab>(initialTab);
  const [overview, setOverview] = useState(initialOverview);
  const [tools, setTools] = useState<Tool[]>(initialTools);
  const [toolsTotal, setToolsTotal] = useState(
    initialToolsTotal ?? initialTools.length
  );
  const [toolsPage, setToolsPage] = useState(1);
  const [toolsTotalPages, setToolsTotalPages] = useState(
    initialToolsTotalPages ?? 1
  );
  const [toolsQuery, setToolsQuery] = useState("");
  const [toolsFilter, setToolsFilter] = useState<
    "all" | "pending_verification" | "verified" | "discontinued"
  >("all");
  const [toolsLoading, setToolsLoading] = useState(false);
  const [selectedToolIds, setSelectedToolIds] = useState<string[]>([]);
  const [bulkCategoryId, setBulkCategoryId] = useState(
    initialCategories[0]?.id || ""
  );
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [submissions, setSubmissions] =
    useState<Submission[]>(initialSubmissions);
  const [users, setUsers] = useState<Profile[]>(initialUsers);
  const [reviews, setReviews] = useState<Review[]>(initialReviews);
  const [reports, setReports] = useState<Report[]>(initialReports);
  const [ads, setAds] = useState<AdvertisementItem[]>(initialAds);
  const [settings, setSettings] = useState<Record<string, unknown>>(
    initialSettings
  );
  const [importLogs, setImportLogs] =
    useState<ImportLogItem[]>(initialImportLogs);
  const [dailyUpdates, setDailyUpdates] =
    useState<DailyUpdateItem[]>(initialDailyUpdates);
  const [syncingDaily, setSyncingDaily] = useState(false);
  const [csvText, setCsvText] = useState(
    "name,website_url,category,pricing_model,short_description,company_name,platforms,has_api,is_open_source\n"
  );
  const [publishImported, setPublishImported] = useState(false);
  const [importing, setImporting] = useState(false);
  const [verifyingUrls, setVerifyingUrls] = useState(false);
  const [urlCheckResults, setUrlCheckResults] = useState<
    Array<{ name: string; url: string; status: number | string; ok: boolean }>
  >([]);

  // Tool modal state
  const [toolModalOpen, setToolModalOpen] = useState(false);
  const [editingToolId, setEditingToolId] = useState<string | undefined>(
    undefined
  );
  const [tName, setTName] = useState("");
  const [tShort, setTShort] = useState("");
  const [tDesc, setTDesc] = useState("");
  const [tUrl, setTUrl] = useState("");
  const [tCatId, setTCatId] = useState(initialCategories[0]?.id || "");
  const [tPricing, setTPricing] = useState<PricingModel>("Freemium");
  const [tStatus, setTStatus] = useState<ToolStatus>("published");
  const [tFeatured, setTFeatured] = useState(false);
  const [tSponsored, setTSponsored] = useState(false);
  const [tVerified, setTVerified] = useState(true);
  const [tTrending, setTTrending] = useState(false);
  const [tEditors, setTEditors] = useState(false);

  // Category modal state
  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [catIcon, setCatIcon] = useState("Sparkles");

  // Ad modal state
  const [adTitle, setAdTitle] = useState("");
  const [adSponsor, setAdSponsor] = useState("");
  const [adUrl, setAdUrl] = useState("");
  const [adPlacement, setAdPlacement] = useState<
    "homepage_banner" | "sidebar" | "category_sponsored"
  >("homepage_banner");

  const [rejectNotes, setRejectNotes] = useState<Record<string, string>>({});

  const fetchToolsPage = async (
    nextQ = toolsQuery,
    nextFilter = toolsFilter,
    nextPage = toolsPage
  ) => {
    setToolsLoading(true);
    try {
      const sp = new URLSearchParams({
        page: String(nextPage),
        limit: "50",
        filter: nextFilter,
      });
      if (nextQ.trim()) sp.set("q", nextQ.trim());
      const res = await fetch(`/api/admin/tools?${sp.toString()}`).then((r) =>
        r.json()
      );
      if (res.tools) {
        setTools(res.tools);
        setToolsTotal(res.total ?? res.tools.length);
        setToolsPage(res.page ?? nextPage);
        setToolsTotalPages(res.totalPages ?? 1);
      }
    } finally {
      setToolsLoading(false);
    }
  };

  const refreshAll = async () => {
    const [ovRes, subsRes, catsRes] = await Promise.all([
      fetch("/api/admin/overview").then((r) => r.json()),
      fetch("/api/admin/submissions").then((r) => r.json()),
      fetch("/api/categories").then((r) => r.json()),
      fetchToolsPage(toolsQuery, toolsFilter, toolsPage),
    ]);
    if (ovRes.overview) setOverview(ovRes.overview);
    if (subsRes.submissions) setSubmissions(subsRes.submissions);
    if (catsRes.categories) setCategories(catsRes.categories);
  };

  const handleBulkAction = async (
    action: "verify" | "reject" | "discontinue" | "activate" | "assign_category"
  ) => {
    if (selectedToolIds.length === 0) return;
    const res = await fetch("/api/admin/tools", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        toolIds: selectedToolIds,
        action,
        category_id: action === "assign_category" ? bulkCategoryId : undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast(data.error || "Bulk action failed", "error");
      return;
    }
    toast(`Updated ${data.updated ?? selectedToolIds.length} tools`, "success");
    setSelectedToolIds([]);
    await refreshAll();
  };

  const openNewToolModal = () => {
    setEditingToolId(undefined);
    setTName("");
    setTShort("");
    setTDesc("");
    setTUrl("");
    setTCatId(categories[0]?.id || "");
    setTPricing("Freemium");
    setTStatus("published");
    setTFeatured(false);
    setTSponsored(false);
    setTVerified(true);
    setTTrending(false);
    setTEditors(false);
    setToolModalOpen(true);
  };

  const openEditToolModal = (tool: Tool) => {
    setEditingToolId(tool.id);
    setTName(tool.name);
    setTShort(tool.short_description);
    setTDesc(tool.description);
    setTUrl(tool.website_url);
    setTCatId(tool.category_id);
    setTPricing(tool.pricing_model);
    setTStatus(tool.status);
    setTFeatured(tool.is_featured);
    setTSponsored(tool.is_sponsored);
    setTVerified(tool.is_verified);
    setTTrending(tool.is_trending);
    setTEditors(tool.is_editors_choice);
    setToolModalOpen(true);
  };

  const handleSaveTool = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/tools", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editingToolId,
        name: tName,
        short_description: tShort,
        description: tDesc,
        website_url: tUrl,
        category_id: tCatId,
        pricing_model: tPricing,
        status: tStatus,
        is_featured: tFeatured,
        is_sponsored: tSponsored,
        is_verified: tVerified,
        is_trending: tTrending,
        is_editors_choice: tEditors,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast(data.error || "Failed to save tool", "error");
      return;
    }
    toast(editingToolId ? "Tool updated" : "Tool created", "success");
    setToolModalOpen(false);
    await refreshAll();
  };

  const handleQuickToggleTool = async (
    tool: Tool,
    patch: Partial<{
      status: ToolStatus;
      is_featured: boolean;
      is_verified: boolean;
      is_trending: boolean;
      is_sponsored: boolean;
      is_active: boolean;
    }>
  ) => {
    const res = await fetch("/api/admin/tools", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: tool.id,
        name: tool.name,
        short_description: tool.short_description,
        description: tool.description,
        website_url: tool.website_url,
        category_id: tool.category_id,
        pricing_model: tool.pricing_model,
        status: patch.status ?? tool.status,
        is_featured: patch.is_featured ?? tool.is_featured,
        is_verified: patch.is_verified ?? tool.is_verified,
        is_trending: patch.is_trending ?? tool.is_trending,
        is_sponsored: patch.is_sponsored ?? tool.is_sponsored,
        is_active: patch.is_active ?? tool.is_active,
      }),
    });
    if (res.ok) {
      toast("Tool updated", "success");
      await refreshAll();
    }
  };

  const handleCsvImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setImporting(true);
    try {
      const res = await fetch("/api/admin/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "csv",
          csvText,
          sourceName: "Admin CSV Import",
          publishImmediately: publishImported,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "CSV import failed");
      toast(
        `Imported ${data.summary.imported} tools (${data.summary.skippedDuplicates} duplicates skipped).`,
        "success"
      );
      const logsRes = await fetch("/api/admin/import").then((r) => r.json());
      if (logsRes.logs) setImportLogs(logsRes.logs);
      await refreshAll();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Import failed", "error");
    } finally {
      setImporting(false);
    }
  };

  const handleApiDiscovery = async (
    provider: "github-ai" | "huggingface-spaces"
  ) => {
    setImporting(true);
    try {
      const res = await fetch("/api/admin/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "api", provider }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "API discovery failed");
      toast(
        `Staged ${data.summary.imported} tools from ${provider} (${data.summary.skippedDuplicates} duplicates skipped).`,
        "success"
      );
      const logsRes = await fetch("/api/admin/import").then((r) => r.json());
      if (logsRes.logs) setImportLogs(logsRes.logs);
      await refreshAll();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Discovery failed", "error");
    } finally {
      setImporting(false);
    }
  };

  const handleVerifyUrls = async () => {
    setVerifyingUrls(true);
    try {
      const res = await fetch("/api/admin/verify-urls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limit: 8 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Verification failed");
      setUrlCheckResults(data.results ?? []);
      toast(`Checked ${data.results?.length ?? 0} official URLs.`, "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed", "error");
    } finally {
      setVerifyingUrls(false);
    }
  };

  const handleRunDailySync = async (windowMode: "daily" | "weekly") => {
    setSyncingDaily(true);
    try {
      const res = await fetch("/api/admin/daily-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ window: windowMode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Daily sync failed");
      if (data.digest?.updates) setDailyUpdates(data.digest.updates);
      toast(
        `${windowMode === "weekly" ? "Weekly" : "Daily"} sync complete: +${data.summary.imported} tools added (${data.summary.verifiedLogos} verified logos).`,
        "success"
      );
      await refreshAll();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Sync failed", "error");
    } finally {
      setSyncingDaily(false);
    }
  };

  const handleDeleteTool = async (id: string) => {
    const res = await fetch("/api/admin/tools", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      toast("Tool deleted", "info");
      await refreshAll();
    }
  };

  const handleReviewSubmission = async (
    submissionId: string,
    decision: "approved" | "rejected"
  ) => {
    const res = await fetch("/api/admin/submissions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        submissionId,
        decision,
        adminNotes: rejectNotes[submissionId] || "",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast(data.error || "Action failed", "error");
      return;
    }
    toast(
      decision === "approved"
        ? "Submission approved and published!"
        : "Submission rejected.",
      "success"
    );
    await refreshAll();
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: catName,
        description: catDesc,
        icon: catIcon,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast(data.error || "Failed to create category", "error");
      return;
    }
    setCatName("");
    setCatDesc("");
    toast("Category saved!", "success");
    await refreshAll();
  };

  const handleDeleteCategory = async (id: string) => {
    const res = await fetch("/api/admin/categories", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast(data.error || "Cannot delete category", "error");
      return;
    }
    toast("Category deleted", "info");
    await refreshAll();
  };

  const handleUpdateUser = async (
    userId: string,
    patch: { role?: "user" | "admin"; is_suspended?: boolean }
  ) => {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, ...patch }),
    });
    if (res.ok) {
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, ...patch } : u))
      );
      toast("User updated", "success");
    }
  };

  const handleModerateReview = async (
    reviewId: string,
    status: "published" | "flagged" | "removed"
  ) => {
    const res = await fetch("/api/admin/reviews", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reviewId, status }),
    });
    if (res.ok) {
      setReviews((prev) =>
        prev.map((r) => (r.id === reviewId ? { ...r, status } : r))
      );
      toast(`Review marked as ${status}`, "success");
    }
  };

  const handleUpdateReport = async (
    reportId: string,
    status: "open" | "resolved" | "dismissed"
  ) => {
    const res = await fetch("/api/admin/reports", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportId, status }),
    });
    if (res.ok) {
      setReports((prev) =>
        prev.map((r) => (r.id === reportId ? { ...r, status } : r))
      );
      toast(`Report ${status}`, "success");
    }
  };

  const handleCreateAd = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/marketing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: adTitle,
        sponsor_name: adSponsor,
        target_url: adUrl,
        placement: adPlacement,
        status: "active",
      }),
    });
    if (res.ok) {
      const mRes = await fetch("/api/admin/marketing").then((r) => r.json());
      setAds(mRes.ads ?? []);
      setAdTitle("");
      setAdSponsor("");
      setAdUrl("");
      toast("Banner advertisement published!", "success");
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ settings }),
    });
    if (res.ok) toast("Settings saved!", "success");
  };

  const TABS: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: "overview", label: "Overview", icon: <Shield className="h-4 w-4" /> },
    { id: "tools", label: `Tools (${toolsTotal})`, icon: <Wrench className="h-4 w-4" /> },
    { id: "logos", label: "Brand Logos", icon: <ImageIcon className="h-4 w-4" /> },
    { id: "import", label: "Import & Verify", icon: <Upload className="h-4 w-4" /> },
    {
      id: "submissions",
      label: `Submissions (${overview.pendingSubmissions})`,
      icon: <Sparkles className="h-4 w-4" />,
    },
    {
      id: "categories",
      label: "Categories",
      icon: <FolderOpen className="h-4 w-4" />,
    },
    { id: "users", label: "Users", icon: <Users className="h-4 w-4" /> },
    {
      id: "moderation",
      label: "Reviews & Reports",
      icon: <Flag className="h-4 w-4" />,
    },
    {
      id: "marketing",
      label: "Marketing",
      icon: <Megaphone className="h-4 w-4" />,
    },
    {
      id: "analytics",
      label: "Analytics",
      icon: <BarChart3 className="h-4 w-4" />,
    },
    {
      id: "settings",
      label: "Settings",
      icon: <Settings className="h-4 w-4" />,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="accent">Protected Admin Console</Badge>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text)] mt-1">
            AiFORALL Admin Dashboard
          </h1>
        </div>
        <Button onClick={openNewToolModal}>
          <Plus className="h-4 w-4" /> Add AI Tool
        </Button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[var(--border)] pb-3">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer",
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

      {/* Overview */}
      {tab === "overview" && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              ["Total Tools", overview.totalTools],
              ["Active Tools", overview.activeTools ?? overview.totalTools],
              ["Verified Logos", overview.verifiedLogos ?? 0],
              ["Missing Logos", overview.missingLogos ?? 0],
              ["Pending Verification", overview.pendingVerificationTools ?? 0],
              ["Duplicate URLs", overview.duplicateCount ?? 0],
              ["Total Categories", overview.totalCategories],
              ["Total Users", overview.totalUsers],
              ["Pending Submissions", overview.pendingSubmissions],
              ["Total Reviews", overview.totalReviews],
              ["Website & Tool Views", overview.websiteVisits],
              ["Outbound Tool Clicks", overview.toolClicks],
              ["Newsletter Subscribers", overview.newsletterSubscribers],
            ].map(([label, val]) => (
              <div
                key={String(label)}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <div className="text-xs text-[var(--muted)]">{label}</div>
                <div className="text-2xl font-bold font-mono text-[var(--text)] mt-1">
                  {val}
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
            <h2 className="text-base font-semibold text-[var(--text)]">
              Recent Admin Audit Log
            </h2>
            {initialAuditLogs.length === 0 ? (
              <p className="text-xs text-[var(--muted)]">
                No admin actions logged yet.
              </p>
            ) : (
              <div className="space-y-2 text-xs">
                {initialAuditLogs.slice(0, 10).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between border-b border-[var(--border)]/60 pb-2"
                  >
                    <span className="font-mono text-[var(--text)]">
                      {log.action} · {log.target_type} ({log.target_id.slice(0, 8)})
                    </span>
                    <span className="text-[var(--muted)]">
                      {formatDate(log.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tools CRUD */}
      {tab === "tools" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
              <div className="text-xs text-[var(--muted)]">Total Tools</div>
              <div className="text-xl font-bold font-mono text-[var(--text)]">
                {overview.totalTools}
              </div>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
              <div className="text-xs text-[var(--muted)]">Active Tools</div>
              <div className="text-xl font-bold font-mono text-emerald-400">
                {overview.activeTools ?? overview.totalTools}
              </div>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
              <div className="text-xs text-[var(--muted)]">
                Pending Verification
              </div>
              <div className="text-xl font-bold font-mono text-amber-400">
                {overview.pendingVerificationTools ?? 0}
              </div>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
              <div className="text-xs text-[var(--muted)]">Duplicate URLs</div>
              <div className="text-xl font-bold font-mono text-[var(--text)]">
                {overview.duplicateCount ?? 0}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
            <Input
              value={toolsQuery}
              onChange={(e) => setToolsQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void fetchToolsPage(toolsQuery, toolsFilter, 1);
                }
              }}
              placeholder="Search tools by name, description, URL..."
              className="max-w-xs"
            />
            <Select
              value={toolsFilter}
              onChange={(e) => {
                const next = e.target.value as
                  | "all"
                  | "pending_verification"
                  | "verified"
                  | "discontinued";
                setToolsFilter(next);
                void fetchToolsPage(toolsQuery, next, 1);
              }}
              className="max-w-[200px]"
            >
              <option value="all">All Tools</option>
              <option value="pending_verification">Pending Verification</option>
              <option value="verified">Verified Only</option>
              <option value="discontinued">Discontinued</option>
            </Select>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => fetchToolsPage(toolsQuery, toolsFilter, 1)}
              disabled={toolsLoading}
            >
              {toolsLoading ? "Searching..." : "Search"}
            </Button>
            <span className="text-xs text-[var(--muted)] ml-auto font-mono">
              {toolsTotal} matched · Page {toolsPage}/{toolsTotalPages}
            </span>
          </div>

          {selectedToolIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#7657FF]/40 bg-[#7657FF]/10 p-3">
              <span className="text-xs font-medium text-[var(--text)] mr-2">
                {selectedToolIds.length} selected
              </span>
              <Button
                size="sm"
                onClick={() => handleBulkAction("verify")}
              >
                Approve & Verify
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => handleBulkAction("reject")}
              >
                Reject
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => handleBulkAction("discontinue")}
              >
                Discontinue
              </Button>
              <div className="flex items-center gap-1.5 ml-auto">
                <Select
                  value={bulkCategoryId}
                  onChange={(e) => setBulkCategoryId(e.target.value)}
                  className="h-8 text-xs max-w-[180px]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleBulkAction("assign_category")}
                >
                  Assign Category
                </Button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
            <table className="w-full text-left text-xs sm:text-sm min-w-[820px]">
              <thead className="border-b border-[var(--border)] text-[var(--muted)]">
                <tr>
                  <th className="p-3 w-8">
                    <input
                      type="checkbox"
                      aria-label="Select all visible tools"
                      checked={
                        tools.length > 0 &&
                        tools.every((t) => selectedToolIds.includes(t.id))
                      }
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedToolIds(tools.map((t) => t.id));
                        } else {
                          setSelectedToolIds([]);
                        }
                      }}
                    />
                  </th>
                  <th className="p-3">Tool</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Pricing</th>
                  <th className="p-3">Verification</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Flags</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {tools.map((tool) => (
                  <tr key={tool.id}>
                    <td className="p-3">
                      <input
                        type="checkbox"
                        aria-label={`Select ${tool.name}`}
                        checked={selectedToolIds.includes(tool.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedToolIds((prev) => [...prev, tool.id]);
                          } else {
                            setSelectedToolIds((prev) =>
                              prev.filter((id) => id !== tool.id)
                            );
                          }
                        }}
                      />
                    </td>
                    <td className="p-3 font-medium">
                      <Link
                        href={`/tools/${tool.slug}`}
                        className="inline-flex items-center gap-2.5 hover:text-[#7657FF]"
                      >
                        <ToolLogo
                          name={tool.name}
                          logoUrl={tool.logo_url}
                          logoStatus={tool.logo_status}
                          altText={tool.logo_alt_text}
                          size="sm"
                        />
                        <span>{tool.name}</span>
                      </Link>
                    </td>
                    <td className="p-3 text-[var(--muted)]">
                      {tool.category_name}
                    </td>
                    <td className="p-3">{tool.pricing_model}</td>
                    <td className="p-3">
                      <Badge
                        variant={
                          tool.verification_status === "verified" ||
                          tool.is_verified
                            ? "accent"
                            : tool.verification_status === "rejected"
                              ? "danger"
                              : "muted"
                        }
                      >
                        {tool.verification_status ||
                          (tool.is_verified ? "verified" : "pending")}
                      </Badge>
                    </td>
                    <td className="p-3">
                      <Badge
                        variant={
                          tool.status === "published" ? "success" : "warning"
                        }
                      >
                        {tool.status}
                      </Badge>
                    </td>
                    <td className="p-3">
                      <div className="flex flex-wrap gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            handleQuickToggleTool(tool, {
                              is_featured: !tool.is_featured,
                            })
                          }
                          className={cn(
                            "px-2 py-0.5 rounded border text-[11px] cursor-pointer",
                            tool.is_featured
                              ? "border-[#7657FF] text-[#A491FF]"
                              : "border-[var(--border)] text-[var(--muted)]"
                          )}
                        >
                          Featured
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleQuickToggleTool(tool, {
                              is_verified: !tool.is_verified,
                            })
                          }
                          className={cn(
                            "px-2 py-0.5 rounded border text-[11px] cursor-pointer",
                            tool.is_verified
                              ? "border-[#24C8B5] text-[#24C8B5]"
                              : "border-[var(--border)] text-[var(--muted)]"
                          )}
                        >
                          Verified
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleQuickToggleTool(tool, {
                              is_trending: !tool.is_trending,
                            })
                          }
                          className={cn(
                            "px-2 py-0.5 rounded border text-[11px] cursor-pointer",
                            tool.is_trending
                              ? "border-amber-400 text-amber-400"
                              : "border-[var(--border)] text-[var(--muted)]"
                          )}
                        >
                          Trending
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleQuickToggleTool(tool, {
                              is_active: !tool.is_active,
                            })
                          }
                          className={cn(
                            "px-2 py-0.5 rounded border text-[11px] cursor-pointer",
                            tool.is_active
                              ? "border-emerald-500/40 text-emerald-400"
                              : "border-red-500/40 text-red-400"
                          )}
                        >
                          {tool.is_active ? "Active" : "Discontinued"}
                        </button>
                      </div>
                    </td>
                    <td className="p-3 text-right space-x-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          handleQuickToggleTool(tool, {
                            status:
                              tool.status === "published"
                                ? "draft"
                                : "published",
                          })
                        }
                      >
                        {tool.status === "published" ? "Unpublish" : "Publish"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEditToolModal(tool)}
                        aria-label={`Edit ${tool.name}`}
                      >
                        <Edit3 className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDeleteTool(tool.id)}
                        aria-label={`Delete ${tool.name}`}
                      >
                        <Trash2 className="h-4 w-4 text-red-400" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between">
            <Button
              variant="secondary"
              size="sm"
              disabled={toolsPage <= 1 || toolsLoading}
              onClick={() => fetchToolsPage(toolsQuery, toolsFilter, toolsPage - 1)}
            >
              Previous Page
            </Button>
            <span className="text-xs text-[var(--muted)] font-mono">
              Page {toolsPage} of {toolsTotalPages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={toolsPage >= toolsTotalPages || toolsLoading}
              onClick={() => fetchToolsPage(toolsQuery, toolsFilter, toolsPage + 1)}
            >
              Next Page
            </Button>
          </div>
        </div>
      )}

      {/* Brand Logos Management */}
      {tab === "logos" && <AdminLogosPanel />}

      {/* Import & Data Quality */}
      {tab === "import" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={handleCsvImport}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-[var(--text)] flex items-center gap-2">
                  <Upload className="h-4 w-4 text-[#7957FF]" />
                  CSV Bulk Import
                </h2>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  aria-label="Upload CSV file"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) setCsvText(await file.text());
                  }}
                  className="text-xs text-[var(--muted)]"
                />
              </div>
              <Textarea
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                className="min-h-[160px] font-mono text-xs"
                placeholder="name,website_url,category,pricing_model,short_description"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-[var(--muted)]">
                  <input
                    type="checkbox"
                    checked={publishImported}
                    onChange={(e) => setPublishImported(e.target.checked)}
                  />
                  Publish immediately (stays unverified until reviewed)
                </label>
                <Button type="submit" disabled={importing}>
                  {importing ? "Importing..." : "Run CSV Import"}
                </Button>
              </div>
            </form>

            <div className="space-y-6">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
                <h2 className="text-base font-semibold text-[var(--text)] flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#17c964]" />
                  Daily & Weekly Automated Launch Sync
                </h2>
                <p className="text-xs text-[var(--muted)]">
                  Fetch newly launched daily and weekly AI tools, check reachability,
                  verify authentic official logos, assign categories/tasks, and publish
                  a Daily Updates entry.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={syncingDaily}
                    onClick={() => handleRunDailySync("daily")}
                  >
                    {syncingDaily ? "Syncing..." : "Run Daily Sync Now"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={syncingDaily}
                    onClick={() => handleRunDailySync("weekly")}
                  >
                    Run Weekly Catch-Up Sync
                  </Button>
                </div>
                {dailyUpdates.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-[var(--border)]/60 text-xs max-h-44 overflow-y-auto">
                    {dailyUpdates.slice(0, 5).map((upd) => (
                      <div
                        key={upd.id}
                        className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)]/40 pb-1.5"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-[var(--text)]">
                            {upd.title}
                          </span>{" "}
                          <Badge variant="success">+{upd.tools_added} tools</Badge>
                        </div>
                        <span className="text-[var(--muted)] font-mono">
                          {upd.update_date}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
                <h2 className="text-base font-semibold text-[var(--text)] flex items-center gap-2">
                  <Globe className="h-4 w-4 text-[#20D5F2]" />
                  Authorized Public API Discovery
                </h2>
                <p className="text-xs text-[var(--muted)]">
                  Discover active open-source AI repositories and public spaces
                  via official APIs. Newly discovered items are staged as
                  pending for admin review and deduplicated by URL.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={importing}
                    onClick={() => handleApiDiscovery("github-ai")}
                  >
                    Discover from GitHub Public API
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={importing}
                    onClick={() => handleApiDiscovery("huggingface-spaces")}
                  >
                    Discover from Hugging Face API
                  </Button>
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
                <h2 className="text-base font-semibold text-[var(--text)] flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  Official URL Health Verification
                </h2>
                <p className="text-xs text-[var(--muted)]">
                  Check live HTTP reachability for listed tool URLs and refresh
                  last verified timestamps.
                </p>
                <Button
                  type="button"
                  size="sm"
                  disabled={verifyingUrls}
                  onClick={handleVerifyUrls}
                >
                  {verifyingUrls ? "Checking URLs..." : "Verify Official URLs"}
                </Button>
                {urlCheckResults.length > 0 && (
                  <div className="space-y-1.5 pt-2 text-xs max-h-40 overflow-y-auto">
                    {urlCheckResults.map((r) => (
                      <div
                        key={r.url}
                        className="flex items-center justify-between border-b border-[var(--border)]/50 pb-1"
                      >
                        <span className="truncate max-w-[200px]">{r.name}</span>
                        <Badge variant={r.ok ? "success" : "danger"}>
                          {r.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
            <h3 className="text-base font-semibold text-[var(--text)]">
              Import History ({importLogs.length})
            </h3>
            {importLogs.length === 0 ? (
              <p className="text-xs text-[var(--muted)]">
                No bulk or API imports run yet.
              </p>
            ) : (
              <div className="space-y-2 text-xs">
                {importLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)]/60 pb-2"
                  >
                    <div>
                      <span className="font-semibold text-[var(--text)]">
                        {log.source_name}
                      </span>{" "}
                      <Badge variant="default">{log.source_type}</Badge>
                      <span className="text-[var(--muted)] ml-2">
                        Processed {log.total_processed} · Imported{" "}
                        {log.imported_count} · Skipped Duplicates{" "}
                        {log.skipped_duplicates}
                      </span>
                    </div>
                    <span className="text-[var(--muted)]">
                      {formatDate(log.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Submissions Moderation */}
      {tab === "submissions" && (
        <div className="space-y-3">
          {submissions.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
              No tool submissions in queue.
            </div>
          ) : (
            submissions.map((sub) => (
              <div
                key={sub.id}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-[var(--text)]">
                        {sub.tool_name}
                      </h3>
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
                      <Badge>{sub.package_tier}</Badge>
                    </div>
                    <p className="text-xs text-[var(--muted)] mt-1">
                      {sub.website_url} · {sub.submitter_email} ·{" "}
                      {sub.category_name} · {sub.pricing_model}
                    </p>
                    <p className="text-sm text-[var(--text)] mt-2">
                      {sub.description}
                    </p>
                  </div>

                  {sub.status === "pending" && (
                    <div className="flex flex-col sm:flex-row gap-2 shrink-0">
                      <Input
                        value={rejectNotes[sub.id] || ""}
                        onChange={(e) =>
                          setRejectNotes((prev) => ({
                            ...prev,
                            [sub.id]: e.target.value,
                          }))
                        }
                        placeholder="Admin note (optional)"
                        className="h-9 w-48"
                      />
                      <Button
                        size="sm"
                        variant="accent"
                        onClick={() =>
                          handleReviewSubmission(sub.id, "approved")
                        }
                      >
                        <Check className="h-4 w-4" /> Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() =>
                          handleReviewSubmission(sub.id, "rejected")
                        }
                      >
                        <X className="h-4 w-4" /> Reject
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Categories CRUD */}
      {tab === "categories" && (
        <div className="space-y-6">
          <form
            onSubmit={handleCreateCategory}
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-medium mb-1">Name</label>
              <Input
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="AI Robotics"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">
                Description
              </label>
              <Input
                required
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Category overview..."
              />
            </div>
            <div className="flex gap-2">
              <Input
                value={catIcon}
                onChange={(e) => setCatIcon(e.target.value)}
                placeholder="Icon"
              />
              <Button type="submit">Add</Button>
            </div>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 flex items-start justify-between gap-2"
              >
                <div>
                  <div className="font-medium text-sm text-[var(--text)]">
                    {cat.name}
                  </div>
                  <div className="text-xs text-[var(--muted)] font-mono">
                    {cat.tool_count ?? 0} tools
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDeleteCategory(cat.id)}
                  aria-label={`Delete ${cat.name}`}
                >
                  <Trash2 className="h-4 w-4 text-red-400" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Users */}
      {tab === "users" && (
        <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
          <table className="w-full text-left text-xs sm:text-sm min-w-[600px]">
            <thead className="border-b border-[var(--border)] text-[var(--muted)]">
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">Email</th>
                <th className="p-3">Role</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="p-3 font-medium">{u.name}</td>
                  <td className="p-3 text-[var(--muted)]">{u.email}</td>
                  <td className="p-3">
                    <Badge variant={u.role === "admin" ? "accent" : "default"}>
                      {u.role}
                    </Badge>
                  </td>
                  <td className="p-3">
                    <Badge variant={u.is_suspended ? "danger" : "success"}>
                      {u.is_suspended ? "suspended" : "active"}
                    </Badge>
                  </td>
                  <td className="p-3 text-right space-x-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleUpdateUser(u.id, {
                          role: u.role === "admin" ? "user" : "admin",
                        })
                      }
                    >
                      Make {u.role === "admin" ? "User" : "Admin"}
                    </Button>
                    <Button
                      size="sm"
                      variant={u.is_suspended ? "accent" : "danger"}
                      onClick={() =>
                        handleUpdateUser(u.id, {
                          is_suspended: !u.is_suspended,
                        })
                      }
                    >
                      {u.is_suspended ? "Unsuspend" : "Suspend"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Reviews & Reports Moderation */}
      {tab === "moderation" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-[var(--text)]">
              User Reviews ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <p className="text-xs text-[var(--muted)]">No reviews yet.</p>
            ) : (
              reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">
                      {rev.user_name} on {rev.tool_name} ({rev.rating}★)
                    </span>
                    <Badge>{rev.status}</Badge>
                  </div>
                  <p className="text-sm text-[var(--muted)]">{rev.comment}</p>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleModerateReview(rev.id, "published")}
                    >
                      Publish
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => handleModerateReview(rev.id, "removed")}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="space-y-3">
            <h2 className="text-base font-semibold text-[var(--text)]">
              Listing Reports ({reports.length})
            </h2>
            {reports.length === 0 ? (
              <p className="text-xs text-[var(--muted)]">No reports filed.</p>
            ) : (
              reports.map((rep) => (
                <div
                  key={rep.id}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">
                      {rep.tool_name} — {rep.reason}
                    </span>
                    <Badge>{rep.status}</Badge>
                  </div>
                  {rep.details && (
                    <p className="text-sm text-[var(--muted)]">{rep.details}</p>
                  )}
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="accent"
                      onClick={() => handleUpdateReport(rep.id, "resolved")}
                    >
                      Resolve
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleUpdateReport(rep.id, "dismissed")}
                    >
                      Dismiss
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Marketing & Banners */}
      {tab === "marketing" && (
        <div className="space-y-8">
          <form
            onSubmit={handleCreateAd}
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4"
          >
            <h2 className="text-base font-semibold text-[var(--text)]">
              Create Homepage / Sponsored Banner
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <Input
                required
                value={adTitle}
                onChange={(e) => setAdTitle(e.target.value)}
                placeholder="Banner headline"
              />
              <Input
                required
                value={adSponsor}
                onChange={(e) => setAdSponsor(e.target.value)}
                placeholder="Sponsor name"
              />
              <Input
                type="url"
                required
                value={adUrl}
                onChange={(e) => setAdUrl(e.target.value)}
                placeholder="https://sponsor.com"
              />
              <Select
                value={adPlacement}
                onChange={(e) =>
                  setAdPlacement(
                    e.target.value as AdvertisementItem["placement"]
                  )
                }
              >
                <option value="homepage_banner">Homepage Banner</option>
                <option value="sidebar">Sidebar</option>
                <option value="category_sponsored">Category Sponsored</option>
              </Select>
            </div>
            <Button type="submit">Publish Sponsored Banner</Button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
              <h3 className="font-semibold text-[var(--text)]">
                Active Banners ({ads.length})
              </h3>
              {ads.length === 0 ? (
                <p className="text-xs text-[var(--muted)]">
                  No sponsored banners configured.
                </p>
              ) : (
                ads.map((ad) => (
                  <div
                    key={ad.id}
                    className="rounded-lg border border-[var(--border)] p-3 text-xs"
                  >
                    <div className="font-semibold">{ad.title}</div>
                    <div className="text-[var(--muted)]">
                      {ad.sponsor_name} · {ad.placement} · {ad.status}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
              <h3 className="font-semibold text-[var(--text)]">
                Newsletter Subscribers ({initialNewsletter.length})
              </h3>
              {initialNewsletter.length === 0 ? (
                <p className="text-xs text-[var(--muted)]">
                  No newsletter subscribers yet.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-60 overflow-y-auto text-xs">
                  {initialNewsletter.map((n) => (
                    <div
                      key={n.id}
                      className="flex justify-between border-b border-[var(--border)]/50 pb-1"
                    >
                      <span>{n.email}</span>
                      <span className="text-[var(--muted)]">{n.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Analytics */}
      {tab === "analytics" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
            <h2 className="text-base font-semibold text-[var(--text)]">
              Top Search Queries
            </h2>
            {initialAnalytics.topSearches.length === 0 ? (
              <p className="text-xs text-[var(--muted)]">
                No search events recorded yet.
              </p>
            ) : (
              initialAnalytics.topSearches.map((s) => (
                <div
                  key={s.query}
                  className="flex justify-between text-sm border-b border-[var(--border)]/50 pb-2"
                >
                  <span>{s.query}</span>
                  <span className="font-mono text-[#24C8B5]">{s.count}</span>
                </div>
              ))
            )}
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
            <h2 className="text-base font-semibold text-[var(--text)]">
              Most Clicked Outbound Tools
            </h2>
            {initialAnalytics.topOutboundTools.length === 0 ? (
              <p className="text-xs text-[var(--muted)]">
                No outbound clicks tracked yet.
              </p>
            ) : (
              initialAnalytics.topOutboundTools.map((t) => (
                <div
                  key={t.slug}
                  className="flex justify-between text-sm border-b border-[var(--border)]/50 pb-2"
                >
                  <Link href={`/tools/${t.slug}`} className="hover:text-[#7657FF]">
                    {t.name}
                  </Link>
                  <span className="font-mono text-[#7657FF]">{t.count}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Settings */}
      {tab === "settings" && (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4 max-w-2xl"
        >
          <h2 className="text-base font-semibold text-[var(--text)]">
            Platform & SEO Configuration
          </h2>
          <div>
            <label className="block text-xs font-medium mb-1">Site Name</label>
            <Input
              value={String(settings.siteName ?? "AiFORALL")}
              onChange={(e) =>
                setSettings((s) => ({ ...s, siteName: e.target.value }))
              }
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Tagline</label>
            <Input
              value={String(
                settings.tagline ?? "One AI Directory. Infinite Possibilities."
              )}
              onChange={(e) =>
                setSettings((s) => ({ ...s, tagline: e.target.value }))
              }
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              Default SEO Meta Description
            </label>
            <Textarea
              value={String(settings.seoDescription ?? "")}
              onChange={(e) =>
                setSettings((s) => ({ ...s, seoDescription: e.target.value }))
              }
            />
          </div>
          <Button type="submit">Save Configuration</Button>
        </form>
      )}

      {/* Create/Edit Tool Modal */}
      <Dialog
        open={toolModalOpen}
        onClose={() => setToolModalOpen(false)}
        title={editingToolId ? "Edit AI Tool" : "Create AI Tool"}
        className="max-w-2xl"
      >
        <form onSubmit={handleSaveTool} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Name *</label>
              <Input
                required
                value={tName}
                onChange={(e) => setTName(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Website URL *
              </label>
              <Input
                type="url"
                required
                value={tUrl}
                onChange={(e) => setTUrl(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <Select
                value={tCatId}
                onChange={(e) => setTCatId(e.target.value)}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Pricing</label>
              <Select
                value={tPricing}
                onChange={(e) => setTPricing(e.target.value as PricingModel)}
              >
                <option value="Free">Free</option>
                <option value="Freemium">Freemium</option>
                <option value="Paid">Paid</option>
                <option value="Free Trial">Free Trial</option>
                <option value="Open Source">Open Source</option>
                <option value="Unknown">Unknown</option>
              </Select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">
              Short Description *
            </label>
            <Input
              required
              minLength={10}
              value={tShort}
              onChange={(e) => setTShort(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              Full Description *
            </label>
            <Textarea
              required
              minLength={20}
              value={tDesc}
              onChange={(e) => setTDesc(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap gap-4 text-xs">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={tVerified}
                onChange={(e) => setTVerified(e.target.checked)}
              />
              Verified
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={tFeatured}
                onChange={(e) => setTFeatured(e.target.checked)}
              />
              Featured
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={tSponsored}
                onChange={(e) => setTSponsored(e.target.checked)}
              />
              Sponsored
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={tTrending}
                onChange={(e) => setTTrending(e.target.checked)}
              />
              Trending
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={tEditors}
                onChange={(e) => setTEditors(e.target.checked)}
              />
              Editor&apos;s Choice
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setToolModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Tool</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
