import Link from "next/link";

import { elevateGate } from "@/components/elevate/gate";
import { Landing } from "@/components/elevate/landing/Landing";
import { Arrow, TopBar } from "@/components/elevate/ui/TopBar";

export const dynamic = "force-dynamic";

const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#classes", label: "Classes" },
  { href: "#courses", label: "Courses" },
  { href: "#about", label: "About" },
];

export default async function ElevateLanding() {
  const denied = await elevateGate("/elevate");
  if (denied) return denied;

  return (
    <>
      <TopBar
        links={LINKS}
        right={
          <>
            <Link href="/sign-in?next=/elevate" className="el-link">Log in</Link>
            <Link href="/elevate/sorting" className="el-btn el-btn-sm">Start <Arrow /></Link>
          </>
        }
      />
      <Landing />
    </>
  );
}
