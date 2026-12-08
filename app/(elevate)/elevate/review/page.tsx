import { auth } from "@clerk/nextjs/server";
import Link from "next/link";

import { elevateGate } from "@/components/elevate/gate";
import { ReviewSession } from "@/components/elevate/review/ReviewSession";
import { TopBar } from "@/components/elevate/ui/TopBar";
import { dashboard } from "@/lib/elevate/dashboard";
import { dueItems } from "@/lib/elevate/due";
import { findItem } from "@/lib/elevate/loader";
import { publicItem } from "@/lib/elevate/mark";

export const dynamic = "force-dynamic";
export const metadata = { title: "Review" };

export default async function Review() {
  const denied = await elevateGate("/elevate/review");
  if (denied) return denied;
  const userId = (await auth()).userId!;
  const d = await dashboard(userId);
  const due = d.course ? await dueItems(userId, d.course.versionId) : [];
  const items = d.course
    ? due.flatMap(({ itemId }) => {
      const f = findItem(d.course!.pack, itemId);
      return f && f.item.type !== "code" ? [publicItem(f.item)] : [];
    })
    : [];

  return (
    <>
      <TopBar links={[{ href: "/elevate/home", label: "Home" }]} />
      <main className="el-frame max-w-3xl space-y-8 py-10">
        <h1 className="el-h2">Review</h1>
        {items.length && d.course
          ? <ReviewSession slug={d.course.slug} items={items} />
          : (
            <div className="space-y-4">
              <p className="el-body">Nothing is due. Come back tomorrow.</p>
              <Link href="/elevate/home" className="el-link">Back to your dashboard <span className="el-arrow" aria-hidden>→</span></Link>
            </div>
          )}
      </main>
    </>
  );
}
