import { cn } from "@/lib/utils";

/** The shop name, lettered like the title on the menu board. */
export function BrandName({ className }: { className?: string }) {
  return <span className={cn("font-display leading-none", className)}>
    <span className="text-brand-pink">Manju</span> <span className="text-brand-yellow">Softy</span> <span className="text-brand-blue">Café</span>
  </span>;
}

export function BrandMark({ className }: { className?: string }) {
  return <img src="/favicon.svg" alt="" width={56} height={56} className={cn("size-14 shrink-0", className)} />;
}
