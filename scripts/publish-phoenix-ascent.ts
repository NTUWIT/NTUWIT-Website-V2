// Publishes a reviewed Phoenix Ascent content file as immutable puzzle versions.
//   yarn publish:phoenix-ascent content/phoenix-ascent/2026-12.json
//   yarn publish:phoenix-ascent --withdraw <puzzleId> <version>
// Re-running on an unchanged file is a no-op. Editing a published day without
// bumping its `version` is refused: runs already played against it must replay
// exactly as scored.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import { and, eq, gte, isNotNull, lt } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { paPuzzleVersions } from "@/lib/db/schema";
import { datesInMonth } from "@/lib/phoenix-ascent/date";
import { validateContent, type PastPrompt } from "@/lib/phoenix-ascent/validate";

async function withdraw(puzzleId: string, version: number) {
  const rows = await db
    .update(paPuzzleVersions)
    .set({ withdrawnAt: new Date() })
    .where(and(eq(paPuzzleVersions.puzzleId, puzzleId), eq(paPuzzleVersions.version, version)))
    .returning({ id: paPuzzleVersions.id });
  console.log(rows.length ? `withdrew ${puzzleId} v${version}` : `no ${puzzleId} v${version}`);
}

async function publish(path: string) {
  const raw = JSON.parse(readFileSync(path, "utf8")) as { kind?: string; month?: string };

  let past: PastPrompt[] = [];
  if (raw.kind === "month" && raw.month) {
    const first = datesInMonth(raw.month)[0]!;
    const from = new Date(Date.parse(`${first}T00:00:00Z`) - 60 * 86_400_000).toISOString().slice(0, 10);
    const rows = await db
      .select({ date: paPuzzleVersions.date, content: paPuzzleVersions.content })
      .from(paPuzzleVersions)
      .where(and(isNotNull(paPuzzleVersions.date), gte(paPuzzleVersions.date, from), lt(paPuzzleVersions.date, first)));
    past = rows.flatMap((r) => r.content.prompts.map((p) => ({ date: r.date!, text: p.text })));
  }

  const { file, errors } = validateContent(raw, past);
  if (!file || errors.length) {
    console.error(errors.join("\n"));
    process.exit(1);
  }
  if (file.status !== "reviewed" || !file.review) {
    console.error("Refusing to publish: set status to \"reviewed\" and add review { reviewer, reviewedAt }.");
    process.exit(1);
  }

  for (const day of file.days) {
    const date = "date" in day ? day.date : null;
    const hash = createHash("sha256").update(JSON.stringify(day)).digest("hex");
    const existing = await db.select().from(paPuzzleVersions).where(eq(paPuzzleVersions.puzzleId, day.puzzleId));
    if (existing.some((v) => v.hash === hash)) continue;
    if (existing.some((v) => v.version === day.version)) {
      console.error(`${day.puzzleId} v${day.version} is already published with different content; bump its version.`);
      process.exit(1);
    }
    await db.insert(paPuzzleVersions).values({
      puzzleId: day.puzzleId,
      date,
      version: day.version,
      scoringVersion: day.scoringVersion,
      hash,
      reviewer: file.review.reviewer,
      content: day,
    });
    console.log(`published ${day.puzzleId} v${day.version}`);
  }
}

async function main() {
  const [first, ...rest] = process.argv.slice(2);
  if (first === "--withdraw" && rest[0] && rest[1]) return withdraw(rest[0], Number(rest[1]));
  if (first) return publish(first);
  console.error("usage: publish-phoenix-ascent <file> | --withdraw <puzzleId> <version>");
  process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
