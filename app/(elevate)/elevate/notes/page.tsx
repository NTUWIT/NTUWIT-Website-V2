import { auth } from "@clerk/nextjs/server";

import { elevateGate } from "@/components/elevate/gate";
import { NotesBrowser } from "@/components/elevate/notes/NotesBrowser";
import { TopBar } from "@/components/elevate/ui/TopBar";
import { href } from "@/lib/elevate/dashboard";
import { listNotes } from "@/lib/elevate/notes";

export const dynamic = "force-dynamic";
export const metadata = { title: "Notes" };

export default async function NotesPage({ searchParams }: PageProps<"/elevate/notes">) {
  const denied = await elevateGate("/elevate/notes");
  if (denied) return denied;
  const userId = (await auth()).userId!;
  const notes = (await listNotes(userId)).map((n) => ({
    id: n.id, title: n.title || "Untitled", updatedAt: n.updatedAt.toISOString(),
    lesson: n.slug && n.nodeId ? href(n.slug, n.nodeId) : null,
  }));
  const id = (await searchParams).id;
  const open = typeof id === "string" && notes.some((n) => n.id === id) ? id : null;
  return (
    <>
      <TopBar links={[{ href: "/elevate/home", label: "Home" }]} />
      <main className="el-frame py-10"><NotesBrowser notes={notes} open={open} /></main>
    </>
  );
}
