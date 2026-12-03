import type { MetadataRoute } from "next";
import { listCategories, listTasks, listTools } from "@/lib/db/catalog-repo";
import { getSiteUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteUrl();
  const staticRoutes = [
    "",
    "/discover",
    "/trending",
    "/just-launched",
    "/most-saved",
    "/free-tools",
    "/categories",
    "/tasks",
    "/submit-ai",
    "/requests",
    "/advertise",
    "/newsletter",
    "/community",
    "/contact",
    "/compare",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: "daily" as const,
    priority: route === "" ? 1 : 0.8,
  }));

  const [{ tools }, categories, tasks] = await Promise.all([
    listTools({ limit: 5000 }),
    listCategories(),
    listTasks(),
  ]);

  const toolEntries = tools.map((t) => ({
    url: `${baseUrl}/tools/${t.slug}`,
    lastModified: new Date(t.updated_at || t.published_at),
    changeFrequency: "weekly" as const,
    priority: 0.9,
  }));

  const categoryEntries = categories.map((c) => ({
    url: `${baseUrl}/categories/${c.slug}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  const taskEntries = tasks.map((tk) => ({
    url: `${baseUrl}/tasks/${tk.slug}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  return [...staticRoutes, ...toolEntries, ...categoryEntries, ...taskEntries];
}
