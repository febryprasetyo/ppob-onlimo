import { cn } from "@/lib/utils";

interface LogoProps {
  size?: number;
  withWordmark?: boolean;
  className?: string;
}

/** ONLIMO logo mark: robot mascot (public/logo-onlimo.png). */
export function Logo({ size = 36, withWordmark = true, className }: LogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo-onlimo.png"
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        className="shrink-0 drop-shadow-[0_0_12px_#22d3ee55]"
        style={{ width: size, height: size }}
      />
      {withWordmark && (
        <span className="font-display text-[19px] font-bold tracking-tight text-[#e6eaf5]">
          ONLIMO
        </span>
      )}
    </span>
  );
}
