import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { isSafeImageUrl } from "@/lib/validation";

/** Shows the item's photo; if there is no link, it's unsafe, or it does not load, shows the item's emoji instead. */
export function ItemPhoto({ src, emoji, className }: { src: string | undefined; emoji: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const safeSrc = src && isSafeImageUrl(src) ? src.trim() : "";
  if (!safeSrc || failed) return <span aria-hidden="true" data-photo-fallback className={cn("grid place-items-center bg-muted text-5xl", className)}>{emoji}</span>;
  return <img src={safeSrc} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} className={cn("bg-muted object-cover", className)} />;
}
