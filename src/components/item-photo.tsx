import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** Shows the item's photo; if there is no link or it does not load, shows the item's emoji instead. */
export function ItemPhoto({ src, emoji, className }: { src: string | undefined; emoji: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (!src || failed) return <span aria-hidden="true" data-photo-fallback className={cn("grid place-items-center bg-muted text-5xl", className)}>{emoji}</span>;
  return <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} className={cn("bg-muted object-cover", className)} />;
}
