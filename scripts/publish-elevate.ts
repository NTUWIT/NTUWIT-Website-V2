/**
 * yarn elevate:publish content/elevate/<slug>
 *
 * Validates the pack, requires a named reviewer, checks every video with
 * oEmbed, and inserts an immutable el_course_versions row. Re-publishing the
 * same version with different content is refused: bump `version` instead.
 */
import { createHash } from "node:crypto";

import { and, eq } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { elCourseVersions } from "@/lib/db/schema";
import { readCourse } from "@/lib/elevate/assemble";
import { checkPack } from "@/lib/elevate/check-pack";
import { oembed } from "@/lib/elevate/video/oembed";

const dir = process.argv[2];
if (!dir) throw new Error("Usage: yarn elevate:publish content/elevate/<slug>");

const files = readCourse(dir);
const { pack, errors } = checkPack(files.pack, { outline: files.outline });
const fail = (msg: string) => { console.error(msg); process.exit(1); };

if (!pack) fail(errors.join("\n"));
if (errors.length) fail(`${errors.map((e) => `✗ ${e}`).join("\n")}\n\nNot published. Run yarn check:elevate ${dir} and fix these first.`);
const reviewer = pack!.review.reviewer?.trim();
if (!reviewer) fail(`Not published: record a reviewer on /admin/elevate/courses/${pack!.slug}/review (or set review.reviewer in course.json or pack.json). Every version needs a named human reviewer.`);

// Hash the authored content, before oEmbed enrichment, so a re-run is stable.
const canonical = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(canonical)
  : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canonical((v as Record<string, unknown>)[k])]))
  : v;
const hash = createHash("sha256").update(JSON.stringify(canonical(pack))).digest("hex");

// The package is CommonJS, so no top-level await.
async function main() {
  const [existing] = await db.select({ hash: elCourseVersions.hash }).from(elCourseVersions)
    .where(and(eq(elCourseVersions.slug, pack!.slug), eq(elCourseVersions.version, pack!.version)));
  if (existing) {
    if (existing.hash === hash) { console.log(`${pack!.slug} v${pack!.version} is already published with this content.`); process.exit(0); }
    fail(`Refused: ${pack!.slug} v${pack!.version} is already published with different content. Published versions never change. Bump "version" to ${pack!.version + 1}.`);
  }

  const now = new Date().toISOString();
  for (const r of pack!.resources.filter((x) => x.kind === "video")) {
    const e = await oembed(r.url);
    r.embeddable = !!e;
    r.verifiedAt = now;
    if (e) {
      r.title = e.title || r.title;
      r.thumbnail = e.thumbnail;
      r.durationSec = e.durationSec ?? r.durationSec;
    } else console.warn(`! "${r.id}" cannot be embedded; learners get a link out and "I have watched this".`);
  }

  await db.insert(elCourseVersions).values({
    slug: pack!.slug,
    version: pack!.version,
    hash,
    content: { ...pack!, status: "published" },
    reviewer: reviewer!,
  });
  console.log(`✓ Published ${pack!.slug} v${pack!.version} (${hash.slice(0, 12)}), reviewed by ${reviewer}.`);
}

void main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
