// yarn demo:people            puts a hundred invented participants into MATCH_DATABASE_URL
// yarn demo:people --remove   takes them out again
//
// For trying the page on your own machine. Point MATCH_DATABASE_URL at a separate Neon branch, because
// real participants would see these people too.
import { setDatabase, saveProfile } from "@/lib/match";
import { neon } from "@neondatabase/serverless";
import { DEMO_PREFIX, PEOPLE } from "./match-eval/people";

async function main() {
  const url = process.env.MATCH_DATABASE_URL;
  if (!url) throw new Error("Add MATCH_DATABASE_URL to .env first.");
  const sql = neon(url);
  setDatabase((text, params) => sql.query(text, params) as Promise<Record<string, unknown>[]>);

  if (process.argv.includes("--remove")) {
    const like = `${DEMO_PREFIX.replace("_", "\\_")}%`;
    await sql.query("DELETE FROM bb_match_pairs WHERE a LIKE $1 OR b LIKE $1", [like]);
    const gone = await sql.query("DELETE FROM bb_match_profiles WHERE user_id LIKE $1 RETURNING 1", [like]);
    return console.log(`Removed ${gone.length} demo participants.`);
  }
  for (const { userId, ...p } of PEOPLE) await saveProfile(userId, null, p);
  console.log(`Added ${PEOPLE.length} demo participants to ${new URL(url).host}. Remove them with: yarn demo:people --remove`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
