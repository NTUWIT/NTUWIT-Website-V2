import "server-only";

import { auth } from "@clerk/nextjs/server";
import Link from "next/link";
import { redirect } from "next/navigation";

import { hasElevateAccess } from "@/lib/auth";

/**
 * Call first in every Elevate page: `const denied = await elevateGate(path); if (denied) return denied;`
 * Signed out goes to sign-in and back. Signed in without the flag gets the
 * inaccessible page, which carries no Elevate data.
 */
export async function elevateGate(path: string): Promise<React.ReactNode | null> {
  if (!(await auth()).userId) redirect(`/sign-in?next=${encodeURIComponent(path)}`);
  if (await hasElevateAccess()) return null;
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
      <h1 className="el-h2">This page is inaccessible</h1>
      <p className="el-body">It is not available to your account.</p>
      <Link href="/" className="el-link">
        Back to the main site <span className="el-arrow" aria-hidden>→</span>
      </Link>
    </main>
  );
}
