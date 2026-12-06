import { openDemo } from "@/lib/db/authActions";

/** "Try the demo": opens the demo organisation without an account. */
export function DemoButton({ label, onNavy = true }: { label: string; onNavy?: boolean }) {
  return (
    <form action={openDemo}>
      <button type="submit" className={`inline-flex h-11 items-center justify-center rounded-btn border px-5 text-[15px] font-semibold ${onNavy ? "border-white/60 text-white hover:bg-white/10" : "border-navy text-navy hover:bg-sel"}`}>{label}</button>
    </form>
  );
}
