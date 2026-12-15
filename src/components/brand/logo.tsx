import { cn } from "@/lib/utils";

interface LogoProps {
  size?: number;
  withWordmark?: boolean;
  className?: string;
}

/** ONLIMO logo mark: cyan→violet gradient tile with an "O" (spec §3b). */
export function Logo({ size = 36, withWordmark = true, className }: LogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        aria-hidden="true"
        className="bg-aurora-gradient inline-flex shrink-0 items-center justify-center font-display font-bold text-[#070b1a] shadow-[0_0_20px_#22d3ee55]"
        style={{ width: size, height: size, borderRadius: size * 0.31, fontSize: size * 0.5 }}
      >
        O
      </span>
      {withWordmark && (
        <span className="font-display text-[19px] font-bold tracking-tight text-[#e6eaf5]">
          ONLIMO
        </span>
      )}
    </span>
  );
}
