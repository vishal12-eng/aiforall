"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Upload,
} from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { ToolLogo } from "@/components/tools/tool-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";
import { formatDate } from "@/lib/utils";
import type { LogoStatus, Tool } from "@/types/database";

interface LogoStats {
  total: number;
  verified: number;
  missing: number;
  broken: number;
  unverified: number;
}

interface LogoAuditItem {
  id: string;
  admin_id: string | null;
  action: string;
  target_type: string;
  target_id: string;
  created_at: string;
}

export function AdminLogosPanel() {
  const { toast } = useApp();
  const [tools, setTools] = useState<Tool[]>([]);
  const [stats, setStats] = useState<LogoStats>({
    total: 0,
    verified: 0,
    missing: 0,
    broken: 0,
    unverified: 0,
  });
  const [auditLogs, setAuditLogs] = useState<LogoAuditItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<
    "all" | LogoStatus
  >("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [probing, setProbing] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Modal state for editing/verifying/uploading a tool's official logo
  const [editingTool, setEditingTool] = useState<Tool | null>(null);
  const [logoUrl, setLogoUrl] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [logoStatus, setLogoStatus] = useState<LogoStatus>("verified");
  const [logoFormat, setLogoFormat] = useState("");
  const [altText, setAltText] = useState("");
  const [notes, setNotes] = useState("");
  const [probeBeforeSave, setProbeBeforeSave] = useState(true);
  const [uploadingFile, setUploadingFile] = useState(false);

  const loadLogos = useCallback(
    async (nextQ = query, nextFilter = statusFilter, nextPage = page) => {
      setLoading(true);
      try {
        const sp = new URLSearchParams({
          status: nextFilter,
          page: String(nextPage),
          limit: "30",
        });
        if (nextQ.trim()) sp.set("q", nextQ.trim());
        const res = await fetch(`/api/admin/logos?${sp.toString()}`);
        const data = await res.json();
        if (res.ok) {
          setTools(data.tools ?? []);
          setStats(data.stats ?? { total: 0, verified: 0, missing: 0, broken: 0, unverified: 0 });
          setTotal(data.total ?? 0);
          setPage(data.page ?? nextPage);
          setTotalPages(data.totalPages ?? 1);
          setAuditLogs(data.logoAuditLogs ?? []);
        }
      } finally {
        setLoading(false);
      }
    },
    [query, statusFilter, page]
  );

  useEffect(() => {
    let active = true;
    fetch("/api/admin/logos?status=all&page=1&limit=30")
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active || !ok) return;
        setTools(data.tools ?? []);
        setStats(
          data.stats ?? {
            total: 0,
            verified: 0,
            missing: 0,
            broken: 0,
            unverified: 0,
          }
        );
        setTotal(data.total ?? 0);
        setPage(data.page ?? 1);
        setTotalPages(data.totalPages ?? 1);
        setAuditLogs(data.logoAuditLogs ?? []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openEditModal = (tool: Tool) => {
    setEditingTool(tool);
    setLogoUrl(tool.logo_url || "");
    setSourceUrl(tool.logo_source_url || tool.website_url || "");
    setLogoStatus(tool.logo_status);
    setLogoFormat(tool.logo_format || "");
    setAltText(tool.logo_alt_text || `${tool.name} official logo`);
    setNotes(tool.logo_notes || "");
    setProbeBeforeSave(true);
  };

  const handleSaveLogo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTool) return;

    const res = await fetch("/api/admin/logos", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        toolId: editingTool.id,
        logo_url: logoUrl.trim() || null,
        logo_source_url: sourceUrl.trim() || null,
        logo_status: logoStatus,
        logo_format: logoFormat.trim() || null,
        logo_alt_text: altText.trim() || null,
        logo_notes: notes.trim() || null,
        probeAsset: probeBeforeSave && logoStatus === "verified",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast(data.error || "Failed to update logo", "error");
      await loadLogos(query, statusFilter, page);
      return;
    }
    toast(`Updated logo status for ${editingTool.name}`, "success");
    setEditingTool(null);
    await loadLogos(query, statusFilter, page);
  };

  const handleUploadAsset = async (file: File) => {
    if (!editingTool) return;
    setUploadingFile(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("toolId", editingTool.id);
      form.append("sourceUrl", sourceUrl || editingTool.website_url);
      const res = await fetch("/api/admin/logos", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Upload failed", "error");
        return;
      }
      toast("Authorized logo asset uploaded and verified!", "success");
      setLogoUrl(data.logo_url || "");
      setLogoStatus("verified");
      setEditingTool(null);
      await loadLogos(query, statusFilter, page);
    } finally {
      setUploadingFile(false);
    }
  };

  const handleQuickStatus = async (
    tool: Tool,
    nextStatus: LogoStatus
  ) => {
    const res = await fetch("/api/admin/logos", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        toolId: tool.id,
        logo_url: nextStatus === "missing" ? null : tool.logo_url,
        logo_source_url: tool.logo_source_url || tool.website_url,
        logo_status: nextStatus,
        logo_format: tool.logo_format,
        logo_alt_text: tool.logo_alt_text || `${tool.name} official logo`,
        logo_notes: `Admin set logo status to ${nextStatus}`,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast(data.error || "Action failed", "error");
      return;
    }
    toast(`${tool.name} marked ${nextStatus}`, "success");
    await loadLogos(query, statusFilter, page);
  };

  const handleBulkLogoAction = async (
    action: "verify" | "mark_missing" | "mark_broken"
  ) => {
    if (selectedIds.length === 0) return;
    const res = await fetch("/api/admin/logos", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toolIds: selectedIds, action }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast(data.error || "Bulk update failed", "error");
      return;
    }
    toast(`Updated ${data.updated ?? selectedIds.length} tool logos`, "success");
    setSelectedIds([]);
    await loadLogos(query, statusFilter, page);
  };

  const handleProbeBatch = async () => {
    setProbing(true);
    try {
      const res = await fetch("/api/admin/logos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limit: 15 }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Probe failed", "error");
        return;
      }
      const brokenCount = (data.results ?? []).filter((r: { ok: boolean }) => !r.ok).length;
      toast(
        `Probed ${(data.results ?? []).length} logo URLs (${brokenCount} broken detected).`,
        brokenCount > 0 ? "info" : "success"
      );
      await loadLogos(query, statusFilter, page);
    } finally {
      setProbing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Stats Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
          <div className="text-xs text-[var(--muted)]">Total Tools</div>
          <div className="text-xl font-bold font-mono text-[var(--text)] mt-0.5">
            {stats.total}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5">
          <div className="text-xs text-emerald-400">Verified Logos</div>
          <div className="text-xl font-bold font-mono text-emerald-400 mt-0.5">
            {stats.verified}
          </div>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
          <div className="text-xs text-[var(--muted)]">Missing Logos</div>
          <div className="text-xl font-bold font-mono text-[var(--text)] mt-0.5">
            {stats.missing}
          </div>
        </div>
        <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-3.5">
          <div className="text-xs text-red-400">Broken Logos</div>
          <div className="text-xl font-bold font-mono text-red-400 mt-0.5">
            {stats.broken}
          </div>
        </div>
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5">
          <div className="text-xs text-amber-400">Unverified</div>
          <div className="text-xl font-bold font-mono text-amber-400 mt-0.5">
            {stats.unverified}
          </div>
        </div>
      </div>

      {/* Controls Toolbar */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void loadLogos(query, statusFilter, 1);
            }
          }}
          placeholder="Search tool name, website, logo URL..."
          className="max-w-xs"
        />
        <Select
          value={statusFilter}
          onChange={(e) => {
            const next = e.target.value as "all" | LogoStatus;
            setStatusFilter(next);
            void loadLogos(query, next, 1);
          }}
          aria-label="Filter by logo status"
          className="max-w-[190px]"
        >
          <option value="all">All Logo States</option>
          <option value="verified">Verified Official</option>
          <option value="missing">Missing Logo</option>
          <option value="broken">Broken Logo</option>
          <option value="unverified">Unverified</option>
        </Select>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => loadLogos(query, statusFilter, 1)}
          disabled={loading}
        >
          {loading ? "Loading..." : "Search"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={handleProbeBatch}
          disabled={probing}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${probing ? "animate-spin" : ""}`} />
          {probing ? "Probing URLs..." : "Check Broken URLs (15)"}
        </Button>
        <span className="ml-auto text-xs font-mono text-[var(--muted)]">
          {total} matched · Page {page}/{totalPages}
        </span>
      </div>

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#7957FF]/40 bg-[#7957FF]/10 p-3">
          <span className="text-xs font-medium text-[var(--text)] mr-2">
            {selectedIds.length} selected
          </span>
          <Button size="sm" onClick={() => handleBulkLogoAction("verify")}>
            <CheckCircle2 className="h-3.5 w-3.5" /> Verify Selected
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => handleBulkLogoAction("mark_missing")}
          >
            Mark Missing
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => handleBulkLogoAction("mark_broken")}
          >
            Mark Broken
          </Button>
        </div>
      )}

      {/* Logo Audit Table */}
      <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
        <table className="w-full text-left text-xs sm:text-sm min-w-[880px]">
          <thead className="border-b border-[var(--border)] text-[var(--muted)]">
            <tr>
              <th className="p-3 w-8">
                <input
                  type="checkbox"
                  aria-label="Select all visible tool logos"
                  checked={
                    tools.length > 0 &&
                    tools.every((t) => selectedIds.includes(t.id))
                  }
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSelectedIds(tools.map((t) => t.id));
                    } else {
                      setSelectedIds([]);
                    }
                  }}
                />
              </th>
              <th className="p-3">Preview</th>
              <th className="p-3">Tool</th>
              <th className="p-3">Status</th>
              <th className="p-3">Format</th>
              <th className="p-3">Official Source</th>
              <th className="p-3">Last Verified</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {tools.map((tool) => (
              <tr key={tool.id}>
                <td className="p-3">
                  <input
                    type="checkbox"
                    aria-label={`Select logo for ${tool.name}`}
                    checked={selectedIds.includes(tool.id)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedIds((p) => [...p, tool.id]);
                      } else {
                        setSelectedIds((p) => p.filter((x) => x !== tool.id));
                      }
                    }}
                  />
                </td>
                <td className="p-3">
                  <ToolLogo
                    name={tool.name}
                    logoUrl={tool.logo_url}
                    logoStatus={tool.logo_status}
                    altText={tool.logo_alt_text}
                    size="md"
                  />
                </td>
                <td className="p-3">
                  <Link
                    href={`/tools/${tool.slug}`}
                    className="font-medium text-[var(--text)] hover:text-[#7957FF]"
                  >
                    {tool.name}
                  </Link>
                  <div className="text-[11px] text-[var(--muted)] truncate max-w-[200px]">
                    {tool.website_url}
                  </div>
                </td>
                <td className="p-3">
                  <Badge
                    variant={
                      tool.logo_status === "verified"
                        ? "success"
                        : tool.logo_status === "broken"
                          ? "danger"
                          : tool.logo_status === "unverified"
                            ? "warning"
                            : "muted"
                    }
                  >
                    {tool.logo_status}
                  </Badge>
                </td>
                <td className="p-3 font-mono text-xs text-[var(--muted)]">
                  {tool.logo_format || "—"}
                </td>
                <td className="p-3 text-xs">
                  {tool.logo_source_url ? (
                    <a
                      href={tool.logo_source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#20D5F2] hover:underline max-w-[180px] truncate"
                    >
                      <span className="truncate">{tool.logo_source_url}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  ) : (
                    <span className="text-[var(--muted)]">—</span>
                  )}
                </td>
                <td className="p-3 text-xs text-[var(--muted)]">
                  {tool.logo_last_verified_at
                    ? formatDate(tool.logo_last_verified_at)
                    : "Never"}
                </td>
                <td className="p-3 text-right space-x-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => openEditModal(tool)}
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit / Upload
                  </Button>
                  {tool.logo_url && tool.logo_status !== "verified" && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleQuickStatus(tool, "verified")}
                    >
                      Verify
                    </Button>
                  )}
                  {tool.logo_status !== "missing" && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleQuickStatus(tool, "missing")}
                    >
                      Missing
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <Button
          size="sm"
          variant="secondary"
          disabled={page <= 1 || loading}
          onClick={() => loadLogos(query, statusFilter, page - 1)}
        >
          Previous Page
        </Button>
        <span className="text-xs font-mono text-[var(--muted)]">
          Page {page} of {totalPages}
        </span>
        <Button
          size="sm"
          variant="secondary"
          disabled={page >= totalPages || loading}
          onClick={() => loadLogos(query, statusFilter, page + 1)}
        >
          Next Page
        </Button>
      </div>

      {/* Logo Audit History */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[var(--text)] flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-[#7957FF]" />
          Recent Logo Verification History
        </h3>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-[var(--muted)]">
            No manual logo verification changes logged yet.
          </p>
        ) : (
          <div className="space-y-1.5 text-xs">
            {auditLogs.slice(0, 10).map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between border-b border-[var(--border)]/50 pb-1.5"
              >
                <span className="font-mono text-[var(--text)]">
                  {log.action} · {log.target_id.slice(0, 12)}
                </span>
                <span className="text-[var(--muted)]">
                  {formatDate(log.created_at)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit / Replace / Upload Official Logo Modal */}
      <Dialog
        open={Boolean(editingTool)}
        onClose={() => setEditingTool(null)}
        title={
          editingTool
            ? `Manage Official Logo — ${editingTool.name}`
            : "Manage Official Logo"
        }
        className="max-w-xl"
      >
        {editingTool && (
          <form onSubmit={handleSaveLogo} className="space-y-4">
            <div className="flex items-center gap-4 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
              <ToolLogo
                name={editingTool.name}
                logoUrl={logoUrl || null}
                logoStatus={logoStatus}
                altText={altText}
                size="lg"
              />
              <div className="min-w-0 text-xs space-y-1">
                <div className="font-semibold text-[var(--text)]">
                  {editingTool.name}
                </div>
                <div className="text-[var(--muted)] truncate">
                  Official website: {editingTool.website_url}
                </div>
                <div className="text-[11px] text-amber-400 flex items-center gap-1">
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  Use only official company-published SVG, PNG, or WebP assets.
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Official Logo Asset URL
              </label>
              <Input
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://example.com/favicon.svg or /logos/tool.svg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Official Verification Source URL *
              </label>
              <Input
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://company.com/brand-assets"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">
                  Verification Status
                </label>
                <Select
                  value={logoStatus}
                  onChange={(e) => setLogoStatus(e.target.value as LogoStatus)}
                >
                  <option value="verified">verified</option>
                  <option value="unverified">unverified</option>
                  <option value="missing">missing</option>
                  <option value="broken">broken</option>
                </Select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Format</label>
                <Select
                  value={logoFormat}
                  onChange={(e) => setLogoFormat(e.target.value)}
                >
                  <option value="">Auto-detect</option>
                  <option value="SVG">SVG</option>
                  <option value="PNG">PNG</option>
                  <option value="WebP">WebP</option>
                </Select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Alt Text</label>
              <Input
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                placeholder={`${editingTool.name} official logo`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Verification Notes
              </label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Verified directly from official site media kit"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-[var(--muted)]">
              <input
                type="checkbox"
                checked={probeBeforeSave}
                onChange={(e) => setProbeBeforeSave(e.target.checked)}
              />
              Probe official URL live (HTTP 200 & SVG/PNG/WebP check) before saving
            </label>

            <div className="rounded-xl border border-dashed border-[var(--border)] p-3 space-y-2">
              <div className="text-xs font-medium text-[var(--text)] flex items-center gap-1.5">
                <Upload className="h-3.5 w-3.5 text-[#20D5F2]" />
                Or Upload Authorized Asset (SVG, PNG, WebP, max 512 KB)
              </div>
              <input
                type="file"
                accept="image/svg+xml,image/png,image/webp"
                disabled={uploadingFile}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleUploadAsset(f);
                }}
                className="text-xs text-[var(--muted)]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingTool(null)}
              >
                Cancel
              </Button>
              <Button type="submit">
                <Sparkles className="h-3.5 w-3.5" /> Save Logo Record
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
