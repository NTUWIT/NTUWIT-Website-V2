"use client";

import { useId } from "react";
import { Icon } from "@/components/beyond-binary/ui/Icons";
import { cn } from "@/lib/beyond-binary/cn";

export const inputStyle =
  "w-full rounded-btn border border-transparent bg-white px-4 py-3 text-p4 leading-[1.35] outline-none transition-colors duration-300 placeholder:text-ink/45 focus:border-ink focus-within:border-ink";

/** What is wrong with a field, right under it. */
export function FieldNote({ id, error }: { id: string; error?: string }) {
  return (
    <p id={id} className={cn("flex items-center gap-[6px] text-[14px] leading-[1.3] text-pink-deep", error && "mt-2")}>
      {error && (
        <>
          <span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full bg-pink-deep text-white">
            <Icon name="alert" className="h-3 w-3" width={3} />
          </span>
          {error}
        </>
      )}
    </p>
  );
}

type Props = {
  label: string;
  value: string;
  max: number;
  rows?: number;
  placeholder?: string;
  error?: string;
  optional?: boolean;
  type?: "text" | "url";
  onChange: (v: string) => void;
  onBlur?: () => void;
};

export function Field({ label, value, max, rows, placeholder, error, optional, type = "text", onChange, onBlur }: Props) {
  const note = useId();
  const shared = {
    value,
    placeholder,
    onBlur,
    maxLength: max,
    autoComplete: "off",
    "aria-invalid": error ? true : undefined,
    "aria-describedby": note,
    className: cn(inputStyle, "mt-[10px] block resize-none", error && "!border-pink-deep"),
  };
  // The count only turns up when it starts to matter.
  const left = max - value.length;
  return (
    <div data-invalid={error ? "" : undefined}>
      <label className="block text-[15px] leading-none">
        <span className="flex justify-between gap-3">
          {label}
          <span className="text-[13px] tabular-nums text-muted">{left <= max * 0.2 && value ? left : optional ? "Optional" : ""}</span>
        </span>
        {rows ? <textarea {...shared} rows={rows} onChange={(e) => onChange(e.target.value)} /> : <input {...shared} type={type} onChange={(e) => onChange(e.target.value)} />}
      </label>
      <FieldNote id={note} error={error} />
    </div>
  );
}
