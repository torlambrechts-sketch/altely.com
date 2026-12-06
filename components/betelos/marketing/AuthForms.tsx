"use client";
import Link from "next/link";
import { useActionState } from "react";
import { Field, TextInput } from "../Field";
import { Button } from "../Button";
import { signIn, signUp, type AuthState } from "@/lib/db/authActions";
import { fill } from "@/lib/domain/format";

type T = Record<string, string>;

/** Centered card used by sign-in and sign-up. */
function AuthCard({ t, title, sub, children, footer }: { t: T; title: string; sub: string; children: React.ReactNode; footer: React.ReactNode }) {
  return (
    <main className="grid min-h-[calc(100vh-72px)] place-items-center bg-[var(--bg)] px-6 py-16">
      <div className="w-full max-w-[440px] rounded-[18px] border border-bd bg-white p-8 shadow-pop">
        <h1 className="m-0 text-[28px] font-bold text-ink">{title}</h1>
        <p className="m-0 mt-1.5 text-[15px] text-t2">{sub}</p>
        <div className="mt-6">{children}</div>
        <p className="m-0 mt-6 text-center text-[14.5px] text-t2">{footer}</p>
      </div>
      <span className="sr-only">{t["auth.secure"]}</span>
    </main>
  );
}

const Err = ({ e }: { e?: string }) => (e ? <p role="alert" className="m-0 rounded-btn px-3 py-2 text-[14.5px]" style={{ background: "var(--st-off-bg)", color: "var(--st-off-tx)" }}>{e}</p> : null);

export function SignInForm({ t, next }: { t: T; next: string }) {
  const [s, action, pending] = useActionState<AuthState, FormData>(signIn, {});
  return (
    <AuthCard t={t} title={t["auth.signInTitle"] ?? ""} sub={t["auth.signInSub"] ?? ""}
      footer={<>{t["auth.noAccount"]} <Link href="/sign-up" className="font-semibold text-navy hover:underline">{t["auth.createAccount"]}</Link></>}>
      <form action={action} className="flex flex-col gap-4">
        <input type="hidden" name="next" value={next} />
        <Field label={t["auth.email"] ?? ""}><TextInput name="email" type="email" autoComplete="email" required defaultValue={s.values?.email} autoFocus /></Field>
        <Field label={t["auth.password"] ?? ""}><TextInput name="password" type="password" autoComplete="current-password" required /></Field>
        <Err e={s.error} />
        <Button variant="primary" size="lg" type="submit" disabled={pending}>{t["auth.signIn"]}</Button>
      </form>
    </AuthCard>
  );
}

export function SignUpForm({ t }: { t: T }) {
  const [s, action, pending] = useActionState<AuthState, FormData>(signUp, {});
  return (
    <AuthCard t={t} title={t["auth.signUpTitle"] ?? ""} sub={t["auth.signUpSub"] ?? ""}
      footer={<>{t["auth.haveAccount"]} <Link href="/sign-in" className="font-semibold text-navy hover:underline">{t["auth.signIn"]}</Link></>}>
      <form action={action} className="flex flex-col gap-4">
        <Field label={t["auth.name"] ?? ""}><TextInput name="name" autoComplete="name" required defaultValue={s.values?.name} autoFocus /></Field>
        <Field label={t["auth.workEmail"] ?? ""}><TextInput name="email" type="email" autoComplete="email" required defaultValue={s.values?.email} /></Field>
        <Field label={t["auth.password"] ?? ""}><TextInput name="password" type="password" autoComplete="new-password" required aria-describedby="pw-hint" /></Field>
        <p id="pw-hint" className="-mt-2 m-0 text-[13px] text-mut">{fill(t["auth.passwordHint"] ?? "", { n: 8 })}</p>
        <Field label={t["auth.org"] ?? ""}><TextInput name="org" autoComplete="organization" required defaultValue={s.values?.org} /></Field>
        <Err e={s.error} />
        <Button variant="primary" size="lg" type="submit" disabled={pending}>{t["auth.createAccount"]}</Button>
      </form>
    </AuthCard>
  );
}
