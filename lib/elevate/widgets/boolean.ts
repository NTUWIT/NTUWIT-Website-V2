/** Tiny boolean parser: ! binds tightest, then &, then |. No eval. */
export function evaluate(expr: string, env: Record<string, boolean>): boolean {
  const t = expr.replace(/\s+/g, "").split("");
  let i = 0;
  const atom = (): boolean => {
    const c = t[i++];
    if (c === "!") return !atom();
    if (c === "(") { const v = or(); i++; return v; }
    if (c && c in env) return env[c]!;
    throw new Error(`unexpected "${c ?? "end"}"`);
  };
  const and = (): boolean => { let v = atom(); while (t[i] === "&") { i++; const r = atom(); v = v && r; } return v; };
  const or = (): boolean => { let v = and(); while (t[i] === "|") { i++; const r = and(); v = v || r; } return v; };
  const v = or();
  if (i !== t.length) throw new Error("trailing input");
  return v;
}
