"use client";

import { useState } from "react";

export function CopyLink({ path, label }: { path: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className="el-pill" onClick={() => navigator.clipboard.writeText(location.origin + path).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}>
      {copied ? "Link copied" : label}
    </button>
  );
}
