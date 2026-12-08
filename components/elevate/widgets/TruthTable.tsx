"use client";

import { useEffect, useMemo, useState } from "react";

import { evaluate } from "@/lib/elevate/widgets/boolean";

import type { WidgetProps } from "./Widget";

type Params = { inputs: string[]; expression: string };

/** Toggle inputs, guess the output for each row, then reveal. */
export function TruthTable({ params, revealed, onTouch, onDescribe }: WidgetProps<Params>) {
  const rows = useMemo(
    () => Array.from({ length: 2 ** params.inputs.length }, (_, r) =>
      Object.fromEntries(params.inputs.map((name, k) => [name, Boolean((r >> (params.inputs.length - 1 - k)) & 1)]))),
    [params.inputs],
  );
  const [guess, setGuess] = useState<Record<number, boolean>>({});
  useEffect(() => {
    onDescribe(rows.map((env) => `${params.inputs.map((n) => `${n} is ${env[n] ? "true" : "false"}`).join(", ")}: ${params.expression} is ${evaluate(params.expression, env) ? "true" : "false"}.`).join("\n"));
  }, [rows, params, onDescribe]);

  const tf = (b: boolean) => (b ? "T" : "F");
  return (
    <table className="el-mono w-full text-sm">
      <thead>
        <tr className="text-[var(--el-ink-3)]">
          {params.inputs.map((n) => <th key={n} className="p-2 text-left font-normal">{n}</th>)}
          <th className="p-2 text-left font-normal">Your guess</th>
          <th className="p-2 text-left font-normal">{params.expression}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((env, r) => {
          const actual = evaluate(params.expression, env);
          return (
            <tr key={r} className="border-t border-[var(--el-hairline)]">
              {params.inputs.map((n) => <td key={n} className="p-2">{tf(env[n]!)}</td>)}
              <td className="p-2">
                <button
                  type="button"
                  className="el-pill"
                  aria-pressed={r in guess}
                  aria-label={`Guess for row ${r + 1}: ${r in guess ? tf(guess[r]!) : "not set"}`}
                  onClick={() => { onTouch(); setGuess((g) => ({ ...g, [r]: !(g[r] ?? false) })); }}
                >
                  {r in guess ? tf(guess[r]!) : "?"}
                </button>
              </td>
              <td className="p-2" style={{ visibility: revealed ? "visible" : "hidden" }}>
                {tf(actual)} {r in guess && (guess[r] === actual ? "✓" : "✗")}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
