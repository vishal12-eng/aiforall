import path from "node:path";
import { createJiti } from "jiti";

async function main() {
  const jiti = createJiti(import.meta.url, {
    alias: {
      "@": path.resolve(process.cwd(), "src"),
    },
  });

  const mod = (await jiti.import("../src/lib/import/daily-sync.ts")) as {
    runDailyAiToolsSync: (opts?: {
      window?: "daily" | "weekly";
      adminId?: string | null;
      maxPerSource?: number;
    }) => Promise<unknown>;
  };

  const arg = process.argv.find((a) => a.startsWith("--window="));
  const raw = arg ? arg.split("=")[1] : "daily";
  const windowMode = raw === "weekly" ? "weekly" : "daily";

  console.log(`[AiFORALL] Starting ${windowMode} AI tools launch sync...`);
  const result = await mod.runDailyAiToolsSync({
    window: windowMode,
    adminId: null,
    maxPerSource: 16,
  });

  console.log(JSON.stringify(result, null, 2));
}

main().catch((err) => {
  console.error("[AiFORALL] Daily sync failed:", err);
  process.exit(1);
});
