import { getAiProviderConfig } from "@/lib/env";
import { listTasks, listTools } from "@/lib/db/catalog-repo";
import type { TaskItem, Tool } from "@/types/database";

const TASK_SYNONYMS: Record<string, string[]> = {
  thumbnail: ["youtube", "image", "photo", "cutout", "poster", "design"],
  youtube: ["thumbnail", "video", "shorts", "clip", "caption", "voiceover"],
  video: ["filmmaking", "clips", "avatar", "editing", "shorts", "dubbing"],
  website: ["no-code", "app", "react", "nextjs", "landing", "ui", "builder"],
  coding: ["code", "ide", "programming", "developer", "debug", "refactor", "git"],
  automate: ["workflow", "zapier", "n8n", "business", "crm", "email", "agent"],
  presentation: ["slides", "deck", "pitch", "powerpoint", "pptx"],
  research: ["paper", "academic", "citation", "study", "literature", "search"],
  voice: ["tts", "narration", "audio", "speech", "podcast", "dubbing"],
  music: ["song", "instrumental", "lyrics", "audio", "track"],
  meeting: ["transcript", "zoom", "notes", "summary", "captions"],
  resume: ["cv", "ats", "job", "interview", "career"],
  data: ["csv", "excel", "sql", "chart", "analytics", "spreadsheet"],
  "3d": ["mesh", "blender", "unity", "model", "texture"],
};

function deterministicTaskRank(
  query: string,
  tools: Tool[],
  tasks: TaskItem[]
): {
  mode: "database" | "ai";
  matchedTasks: TaskItem[];
  tools: Tool[];
} {
  const cleanQuery = query.trim().toLowerCase();
  const baseTokens = cleanQuery
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !["want", "need", "help", "with", "that", "from", "make", "create", "build"].includes(w));

  const expandedTokens = new Set(baseTokens);
  for (const tok of baseTokens) {
    for (const [key, syns] of Object.entries(TASK_SYNONYMS)) {
      if (tok.includes(key) || key.includes(tok)) {
        syns.forEach((s) => expandedTokens.add(s));
      }
    }
  }

  const matchedTasks = tasks
    .map((task) => {
      const text = `${task.name} ${task.description} ${task.category_name ?? ""}`.toLowerCase();
      let score = 0;
      for (const tok of expandedTokens) {
        if (text.includes(tok)) score += 3;
      }
      if (task.name.toLowerCase().includes(cleanQuery)) score += 10;
      return { task, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((item) => item.task);

  const rankedTools = tools
    .map((tool) => {
      const haystack = [
        tool.name,
        tool.short_description,
        tool.description,
        tool.category_name ?? "",
        ...tool.tags,
        ...tool.features,
        ...tool.use_cases,
      ]
        .join(" ")
        .toLowerCase();

      let score = 0;
      if (tool.name.toLowerCase().includes(cleanQuery)) score += 25;
      for (const tok of baseTokens) {
        if (tool.name.toLowerCase().includes(tok)) score += 12;
        if ((tool.category_name ?? "").toLowerCase().includes(tok)) score += 8;
        if (tool.tags.some((t) => t.toLowerCase().includes(tok))) score += 6;
        if (haystack.includes(tok)) score += 4;
      }
      for (const tok of expandedTokens) {
        if (!baseTokens.includes(tok) && haystack.includes(tok)) score += 2;
      }
      if (
        matchedTasks.some(
          (mt) => mt.category_id && mt.category_id === tool.category_id
        )
      ) {
        score += 5;
      }
      if (score > 0 && tool.is_verified) {
        score += 2;
      }
      return { ...tool, relevance_score: score };
    })
    .filter((t) => (t.relevance_score ?? 0) > 0)
    .sort((a, b) => (b.relevance_score ?? 0) - (a.relevance_score ?? 0));

  return {
    mode: "database",
    matchedTasks,
    tools: rankedTools.slice(0, 12),
  };
}

export async function discoverToolsByTask(query: string): Promise<{
  mode: "database" | "ai";
  matchedTasks: TaskItem[];
  tools: Tool[];
}> {
  const [{ tools }, tasks] = await Promise.all([
    listTools({ limit: 5000 }),
    listTasks(),
  ]);

  const fallback = deterministicTaskRank(query, tools, tasks);
  const aiConfig = getAiProviderConfig();
  if (!aiConfig.provider || !aiConfig.apiKey || !query.trim()) {
    return fallback;
  }

  // Optional server-side AI semantic ranking strictly constrained to database tools
  try {
    const catalogSummary = tools.map((t) => ({
      slug: t.slug,
      name: t.name,
      category: t.category_name,
      short_description: t.short_description,
      tags: t.tags,
    }));

    const prompt = `You are an AI tool matching engine. Given the user's task: "${query.slice(0, 300)}", select up to 8 most relevant tool slugs strictly from this JSON catalog and return ONLY a JSON array of slugs in relevance order: ${JSON.stringify(catalogSummary)}`;

    let rawText = "";
    if (aiConfig.provider === "openai") {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${aiConfig.apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [{ role: "user", content: prompt }],
          temperature: 0.1,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        rawText = json.choices?.[0]?.message?.content ?? "";
      }
    } else if (aiConfig.provider === "gemini") {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${aiConfig.apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
        }
      );
      if (res.ok) {
        const json = await res.json();
        rawText = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      }
    }

    const match = rawText.match(/\[[\s\S]*\]/);
    if (match) {
      const slugs = JSON.parse(match[0]) as string[];
      const toolBySlug = new Map(tools.map((t) => [t.slug, t]));
      const aiTools = slugs
        .map((s) => toolBySlug.get(s))
        .filter(Boolean) as Tool[];
      if (aiTools.length > 0) {
        return {
          mode: "ai",
          matchedTasks: fallback.matchedTasks,
          tools: aiTools,
        };
      }
    }
  } catch {
    // Graceful fallback to deterministic database search
  }

  return fallback;
}
