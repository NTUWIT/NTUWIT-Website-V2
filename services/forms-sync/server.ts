// Mirrors the Microsoft Forms response workbook in ntuwit's OneDrive and
// serves the sign-ups over HTTP. No dependencies: Node 23.6+ runs this as-is.
//   node --env-file=.env server.ts login   one-time device-code sign-in
//   node --env-file=.env server.ts serve   poll the workbook, serve the API
//   node server.ts check                   self-check of the diff logic
import assert from "node:assert/strict";
import { timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";

const env = process.env;
const AUTH = `https://login.microsoftonline.com/${env.TENANT || "organizations"}/oauth2/v2.0`;
const GRAPH = "https://graph.microsoft.com/v1.0";
const SCOPE = "offline_access User.Read Files.Read";
const DATA = new URL("./data/", import.meta.url);
const TOKEN_FILE = new URL("token.json", DATA);
const STATE_FILE = new URL("responses.json", DATA);

type Row = Record<string, string>;
type State = { cTag: string | null; syncedAt: string | null; rows: Row[] };

/* ---------- diff ---------- */

// Forms workbooks start with an "ID" column; fall back to the row number.
const keyOf = (row: Row, i: number) => row.ID || String(i + 1);

/** Turns a used range (header row first) into rows, and picks out the unseen ones. */
export function diff(prev: Row[], values: string[][]) {
  const [header = [], ...body] = values;
  const rows = body
    .filter((r) => r.some((c) => c !== ""))
    .map((r) => Object.fromEntries(header.map((h, j) => [h, r[j] ?? ""])) as Row);
  const seen = new Set(prev.map(keyOf));
  return { rows, fresh: rows.filter((r, i) => !seen.has(keyOf(r, i))) };
}

/* ---------- auth (OAuth device code + rotating refresh token) ---------- */

async function post(url: string, body: Record<string, string>) {
  const res = await fetch(url, { method: "POST", body: new URLSearchParams(body) });
  return res.json() as Promise<Record<string, string | number>>;
}

function saveJson(file: URL, value: unknown) {
  mkdirSync(DATA, { recursive: true });
  writeFileSync(file, JSON.stringify(value, null, 2), { mode: 0o600 }); // holds tokens / personal data
}

let access = { token: "", expires: 0 };

async function accessToken() {
  if (Date.now() < access.expires) return access.token;
  if (!existsSync(TOKEN_FILE)) throw new Error("not signed in: run `npm run login`");
  const { refresh_token } = JSON.parse(readFileSync(TOKEN_FILE, "utf8"));
  const t = await post(`${AUTH}/token`, { grant_type: "refresh_token", client_id: env.CLIENT_ID!, refresh_token, scope: SCOPE });
  if (t.error) throw new Error(`token refresh failed (${t.error}): run \`npm run login\` again`);
  saveJson(TOKEN_FILE, { refresh_token: t.refresh_token });
  access = { token: String(t.access_token), expires: Date.now() + (Number(t.expires_in) - 120) * 1000 };
  return access.token;
}

async function graph(path: string) {
  const res = await fetch(GRAPH + path, { headers: { authorization: `Bearer ${await accessToken()}` } });
  if (!res.ok) throw new Error(`Graph ${res.status} ${path}: ${await res.text()}`);
  return res.json();
}

async function login() {
  const dc = await post(`${AUTH}/devicecode`, { client_id: env.CLIENT_ID!, scope: SCOPE });
  if (dc.error) throw new Error(String(dc.error_description));
  console.log(dc.message); // "To sign in, use a web browser to open … and enter the code …"
  let wait = Number(dc.interval) * 1000;
  for (;;) {
    await new Promise((r) => setTimeout(r, wait));
    const t = await post(`${AUTH}/token`, {
      grant_type: "urn:ietf:params:oauth:grant-type:device_code", client_id: env.CLIENT_ID!, device_code: String(dc.device_code),
    });
    if (t.error === "authorization_pending") continue;
    if (t.error === "slow_down") { wait += 5000; continue; }
    if (t.error) throw new Error(String(t.error_description));
    saveJson(TOKEN_FILE, { refresh_token: t.refresh_token });
    const me = await graph("/me?$select=userPrincipalName");
    console.log(`signed in as ${me.userPrincipalName}`);
    return;
  }
}

/* ---------- sync ---------- */

let state: State = existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, "utf8")) : { cTag: null, syncedAt: null, rows: [] };

async function sync() {
  const path = env.WORKBOOK_PATH!.split("/").map(encodeURIComponent).join("/");
  const item = await graph(`/me/drive/root:${path}?$select=id,cTag`);
  // cTag only changes when the content does, so idle polls cost one tiny request.
  if (item.cTag === state.cTag) return [];
  const sheet = encodeURIComponent((env.WORKSHEET || "Sheet1").replaceAll("'", "''"));
  const range = await graph(`/me/drive/items/${item.id}/workbook/worksheets('${sheet}')/usedRange(valuesOnly=true)?$select=text`);
  const { rows, fresh } = diff(state.rows, range.text);
  state = { cTag: item.cTag, syncedAt: new Date().toISOString(), rows };
  saveJson(STATE_FILE, state);
  for (const r of fresh) console.log(`new sign-up #${r.ID ?? "?"}`); // no names in logs
  return fresh;
}

let running: Promise<Row[]> | null = null;
const syncOnce = () => (running ??= sync().finally(() => (running = null)));

async function poll() {
  await syncOnce().catch((e) => console.error(e.message));
  setTimeout(poll, Number(env.POLL_SECONDS || 60) * 1000);
}

/* ---------- http ---------- */

function serve() {
  const token = env.API_TOKEN ?? "";
  if (token.length < 32) throw new Error("set API_TOKEN to 32+ characters (openssl rand -hex 32)");
  if (!env.CLIENT_ID || !env.WORKBOOK_PATH) throw new Error("set CLIENT_ID and WORKBOOK_PATH");
  const expected = Buffer.from(`Bearer ${token}`);
  const authed = (h = "") => { const got = Buffer.from(h); return got.length === expected.length && timingSafeEqual(got, expected); };

  createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://x");
    const send = (status: number, body: unknown) => {
      res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(body));
    };
    if (req.method === "GET" && url.pathname === "/health") return send(200, { ok: true, syncedAt: state.syncedAt });
    if (!authed(req.headers.authorization)) return send(401, { error: "unauthorized" });
    try {
      // GET /responses?since=<ID>: rows after that form response ID (all rows without it).
      if (req.method === "GET" && url.pathname === "/responses") {
        const since = Number(url.searchParams.get("since") ?? 0);
        return send(200, { syncedAt: state.syncedAt, rows: state.rows.filter((r) => Number(r.ID) > since) });
      }
      // POST /refresh: pull now, e.g. from a Power Automate "new response" flow.
      if (req.method === "POST" && url.pathname === "/refresh") return send(200, { fresh: (await syncOnce()).length });
      send(404, { error: "not found" });
    } catch (e) {
      send(502, { error: (e as Error).message });
    }
  }).listen(Number(env.PORT || 8787), env.HOST || "127.0.0.1", () => console.log(`forms-sync on ${env.HOST || "127.0.0.1"}:${env.PORT || 8787}`));
  poll();
}

/* ---------- check ---------- */

function check() {
  const sheet = [["ID", "Name", "Email"], ["1", "Ada", "a@e.ntu.edu.sg"], ["2", "Grace", "g@e.ntu.edu.sg"], ["", "", ""]];
  const first = diff([], sheet);
  assert.equal(first.rows.length, 2, "blank rows dropped");
  assert.deepEqual(first.rows[1], { ID: "2", Name: "Grace", Email: "g@e.ntu.edu.sg" });
  assert.equal(first.fresh.length, 2, "everything is new on the first sync");
  const next = diff(first.rows, [...sheet.slice(0, 3), ["3", "Linus", "l@e.ntu.edu.sg"]]);
  assert.deepEqual(next.fresh.map((r) => r.ID), ["3"], "only the new response");
  const deleted = diff(next.rows, [sheet[0]!, ["3", "Linus", "l@e.ntu.edu.sg"]]);
  assert.equal(deleted.fresh.length, 0, "deleting old rows is not a new sign-up");
  assert.deepEqual(diff([], [["Name"], ["Ada"]]).rows[0], { Name: "Ada" }, "works without an ID column");
  console.log("forms-sync checks passed");
}

const command = process.argv[2];
if (command === "login") await login();
else if (command === "serve") serve();
else if (command === "check") check();
else console.log("usage: node --env-file=.env server.ts login|serve|check");
