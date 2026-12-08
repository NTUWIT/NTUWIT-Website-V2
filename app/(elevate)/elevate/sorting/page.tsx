import { elevateGate } from "@/components/elevate/gate";
import { Ceremony } from "@/components/elevate/sorting/Ceremony";
import { publicBank } from "@/lib/elevate/quiz/bank";

export const dynamic = "force-dynamic";
export const metadata = { title: "Find your starting point" };

export default async function SortingPage() {
  const denied = await elevateGate("/elevate/sorting");
  if (denied) return denied;
  return <Ceremony bank={publicBank()} />;
}
