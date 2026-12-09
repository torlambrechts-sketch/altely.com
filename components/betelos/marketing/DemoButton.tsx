import { openDemo } from "@/lib/db/authActions";

/** "Try the demo": opens the demo organisation without an account. */
export function DemoButton({ label, onNavy = true }: { label: string; onNavy?: boolean }) {
  return (
    <form action={openDemo}>
      <button type="submit" className={`inline-flex h-11 items-center justify-center rounded-control border px-5 text-base font-semibold ${onNavy ? "border-white/60 text-on-accent hover:bg-surface/10" : "border-accent text-accent hover:bg-selected"}`}>{label}</button>
    </form>
  );
}
