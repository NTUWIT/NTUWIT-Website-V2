"use server";

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/auth";

/**
 * Records the human reviewer in the course files on disk. Review runs on a
 * local checkout (content/elevate/OPERATIONS.md), so this edits the file the
 * admin will commit and publish from.
 */
export async function recordReviewer(slug: string, form: FormData) {
  await requireAdmin();
  const name = String(form.get("reviewer") ?? "").trim().slice(0, 80);
  if (!/^[a-z0-9-]+$/.test(slug) || !name) return;
  const dir = join(process.cwd(), "content", "elevate", slug);
  const file = ["pack.json", "course.json"].map((f) => join(dir, f)).find(existsSync);
  if (!file) return;
  const data = JSON.parse(readFileSync(file, "utf8"));
  data.review = { reviewer: name, reviewedAt: new Date().toISOString().slice(0, 10) };
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
  revalidatePath(`/admin/elevate/courses/${slug}/review`);
}
