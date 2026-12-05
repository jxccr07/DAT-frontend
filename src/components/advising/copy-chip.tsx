"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import clsx from "clsx";

/** A small copy button beside a value (email, phone). Says "copied" for two seconds. */
export function CopyButton({ value, label, copiedLabel }: { value: string; label: string; copiedLabel: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(value);
      ok = true;
    } catch {
      ok = legacyCopy(value); // clipboard API blocked (older browsers, embedded views, plain http)
    }
    setCopied(ok);
    if (ok) setTimeout(() => setCopied(false), 2000);
  };
  return (
    <>
      <button
        type="button"
        onClick={copy}
        title={copied ? copiedLabel : label}
        aria-label={copied ? copiedLabel : label}
        className={clsx(
          "grid size-8 shrink-0 place-items-center rounded-full transition-colors duration-200",
          copied ? "bg-ok-soft text-ok" : "text-muted hover:bg-surface-2 hover:text-fg",
        )}
      >
        {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
      </button>
      <span className="sr-only" aria-live="polite">
        {copied ? copiedLabel : ""}
      </span>
    </>
  );
}

/** Fallback for browsers that block the clipboard API: copy through a hidden, selected text field. */
function legacyCopy(value: string) {
  const field = document.createElement("textarea");
  field.value = value;
  field.setAttribute("readonly", "");
  field.style.cssText = "position:fixed;opacity:0;pointer-events:none";
  document.body.appendChild(field);
  field.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  field.remove();
  return ok;
}
