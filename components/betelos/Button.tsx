import { cn } from "./cn";

type Props = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "className" | "style"> & { variant?: "primary" | "outline" | "ghost" | "danger"; size?: "sm" | "lg" };

/** The one button. Variants only, no style overrides. sm (36 px) everywhere in the app; lg (44 px) for marketing and auth pages. */
const classes = (variant: NonNullable<Props["variant"]>, size: NonNullable<Props["size"]>) => cn(
  "inline-flex items-center justify-center gap-2 rounded-control border px-4 font-semibold whitespace-nowrap transition-colors disabled:opacity-50 disabled:cursor-not-allowed",
  size === "sm" ? "h-9 text-sm" : "h-11 text-base px-5",
  variant === "primary" && "bg-accent border-accent text-on-accent hover:bg-accent-hover",
  variant === "outline" && "bg-surface border-accent text-accent hover:bg-selected",
  variant === "ghost" && "bg-transparent border-transparent text-accent hover:bg-selected",
  variant === "danger" && "bg-danger border-danger text-on-accent hover:opacity-90",
);

export function Button({ variant = "outline", size = "sm", ...rest }: Props) {
  return <button {...rest} className={classes(variant, size)} />;
}

/** A link that looks like the button (navigation, e.g. "Start review"); same variants. */
export function LinkButton({ href, variant = "outline", size = "sm", children }: { href: string; variant?: Props["variant"]; size?: Props["size"]; children: React.ReactNode }) {
  return <a href={href} className={classes(variant ?? "outline", size ?? "sm")}>{children}</a>;
}
