import "server-only";

import { request } from "node:https";

/**
 * Messages to the organisers' Telegram group. Uses https over IPv4 rather than fetch: Telegram answers on both
 * IPv4 and IPv6, and Node's fetch gives up with a bare "fetch failed" on networks where IPv6 leads nowhere.
 */

const TRIES = 3;

export const isTelegramSet = () => Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim() && process.env.TELEGRAM_CHAT_ID?.trim());

type Answer = { ok: boolean; error_code?: number; description?: string; parameters?: { migrate_to_chat_id?: number; retry_after?: number } };

function post(token: string, body: string): Promise<Answer> {
  return new Promise((resolve, reject) => {
    const req = request(
      { host: "api.telegram.org", path: `/bot${token}/sendMessage`, method: "POST", family: 4, timeout: 6000, headers: { "content-type": "application/json", "content-length": Buffer.byteLength(body) } },
      (res) => {
        let text = "";
        res.setEncoding("utf8");
        res.on("data", (d: string) => (text += d));
        res.on("error", reject);
        res.on("end", () => {
          try {
            resolve(JSON.parse(text) as Answer);
          } catch {
            reject(new Error(`Telegram answered ${res.statusCode}`));
          }
        });
      },
    );
    req.on("timeout", () => req.destroy(Object.assign(new Error("Telegram took too long"), { code: "ETIMEDOUT" })));
    req.on("error", reject);
    req.end(body);
  });
}

/** What went wrong, in words an organiser can act on. Never includes the token. */
function explain(a: Answer): string {
  if (a.error_code === 401 || a.error_code === 404) return "Telegram does not recognise the bot token.";
  if (/chat not found/i.test(a.description ?? "")) return "Telegram cannot find the chat. Check TELEGRAM_CHAT_ID and that the bot is in the group.";
  if (a.error_code === 403) return "The bot is not in the group, or may not write there.";
  return `Telegram refused: ${a.description ?? a.error_code}`;
}

/** Sends one message, trying again if the connection fails. Throws with the reason if it cannot. */
export async function tellOrganisers(text: string, send = post) {
  if (!isTelegramSet()) throw new Error("Telegram is not set up.");
  const token = process.env.TELEGRAM_BOT_TOKEN!.trim();
  let chat: string | number = process.env.TELEGRAM_CHAT_ID!.trim();
  let why = "";
  for (let i = 0; i < TRIES; i++) {
    try {
      const a = await send(token, JSON.stringify({ chat_id: chat, text, disable_web_page_preview: true }));
      if (a.ok) return;
      why = explain(a);
      // Telegram gives a group a new id when it grows into a supergroup, and says what it is.
      if (a.parameters?.migrate_to_chat_id) chat = a.parameters.migrate_to_chat_id;
      else if (a.error_code !== 429 && (a.error_code ?? 500) < 500) break;
    } catch (e) {
      const { code, message } = e as { code?: string; message: string };
      why = `Could not reach Telegram (${code ?? message}).`;
    }
    if (i < TRIES - 1) await new Promise((r) => setTimeout(r, 400 * (i + 1)));
  }
  throw new Error(why);
}
