import clsx from "clsx";

/** Soft colours picked from the name, so a student keeps the same one everywhere. */
const TONES = ["bg-brand-soft text-brand", "bg-ok-soft text-ok", "bg-warn-soft text-warn", "bg-info-soft text-info", "bg-bad-soft text-bad"];

export function avatarTone(name: string) {
  return TONES[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % TONES.length];
}

/** First letter of the name, skipping a title such as "د." or "Dr.". */
export function initialOf(name: string) {
  const words = name.trim().split(/\s+/).filter((w) => !/^(د\.?|dr\.?)$/i.test(w));
  return (words[0] ?? name).charAt(0);
}

export function Avatar({ name, dot, size = "md" }: { name: string; dot?: boolean; size?: "sm" | "md" }) {
  return (
    <span className="relative shrink-0">
      <span
        className={clsx("grid place-items-center rounded-full font-bold", size === "md" ? "size-11 text-base" : "size-9 text-sm", avatarTone(name))}
        aria-hidden
      >
        {initialOf(name)}
      </span>
      {dot && <span className="absolute -end-0.5 -top-0.5 size-3.5 rounded-full border-2 border-surface bg-brand" aria-hidden />}
    </span>
  );
}
