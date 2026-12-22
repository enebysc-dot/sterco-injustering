"use client";

import { useState } from "react";
import { parseSvNumber } from "@/lib/format";

export function TextField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input className="input" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function formatEdit(value: number | null): string {
  return value == null ? "" : String(value).replace(".", ",");
}

export function NumField({
  label,
  value,
  onChange,
  suffix,
}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  suffix?: string;
}) {
  const [text, setText] = useState(formatEdit(value));
  const [focused, setFocused] = useState(false);
  const shown = focused ? text : formatEdit(value);

  return (
    <label className="field">
      <span>
        {label}
        {suffix ? ` (${suffix})` : ""}
      </span>
      <input
        className="input"
        inputMode="decimal"
        enterKeyHint="done"
        value={shown}
        onFocus={() => {
          setText(formatEdit(value));
          setFocused(true);
        }}
        onBlur={() => {
          setFocused(false);
          onChange(parseSvNumber(text));
        }}
        onChange={(e) => {
          const next = e.target.value.replace(/[^\d.,-]/g, "");
          setText(next);
          if (next.endsWith(",") || next.endsWith(".") || next === "" || next === "-") {
            if (next === "") onChange(null);
            return;
          }
          onChange(parseSvNumber(next));
        }}
      />
    </label>
  );
}

export function CheckRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}
