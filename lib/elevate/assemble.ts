import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Reads a course folder. Either a whole pack.json, or the staged pieces the
 * chats produce: course.json (metadata), outline.json (units), nodes/<id>.json.
 */
export type CourseFiles = { pack: unknown; outline?: unknown; secondPass?: unknown; braindump?: string };

const json = (dir: string, f: string) => (existsSync(join(dir, f)) ? JSON.parse(readFileSync(join(dir, f), "utf8")) : undefined);

export function readCourse(dir: string): CourseFiles {
  const outline = json(dir, "outline.json") as { units?: { id: string; title: string; nodes: { id: string }[] }[] } | undefined;
  const braindump = existsSync(join(dir, "braindump.md")) ? readFileSync(join(dir, "braindump.md"), "utf8") : undefined;
  const secondPass = json(dir, "second-pass.json");
  let pack = json(dir, "pack.json");
  if (pack === undefined) {
    const course = json(dir, "course.json");
    if (course === undefined) throw new Error(`${dir} has neither pack.json nor course.json.`);
    const nodesDir = join(dir, "nodes");
    const nodes = existsSync(nodesDir) ? readdirSync(nodesDir).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(readFileSync(join(nodesDir, f), "utf8"))) : [];
    const units = (outline?.units ?? []).map((u) => ({ id: u.id, title: u.title, nodeIds: u.nodes.map((n) => n.id) }));
    pack = { ...course, units, nodes };
  }
  return { pack, outline, secondPass, braindump };
}
