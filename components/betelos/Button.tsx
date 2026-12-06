import { cn } from "./cn";

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "outline" | "ghost" | "danger"; size?: "sm" | "lg" };

/** The one button. Radius 8 px; 36 px (sm) on every page, 44 px only for hero actions. */
export function Button({ variant = "outline", size = "sm", className, ...rest }: Props) {
  return (
    <button
      {...rest}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-btn border px-3.5 font-semibold whitespace-nowrap transition-colors disabled:opacity-50 disabled:cursor-not-allowed",
        size === "sm" ? "h-9 text-[14.5px]" : "h-11 text-[15px] px-5",
        variant === "primary" && "bg-navy border-navy text-white hover:bg-navy-2",
        variant === "outline" && "bg-white border-navy text-navy hover:bg-sel",
        variant === "ghost" && "bg-transparent border-transparent text-navy hover:bg-sel",
        variant === "danger" && "bg-[var(--st-off-dot)] border-[var(--st-off-dot)] text-white hover:opacity-90",
        className,
      )}
    />
  );
}
