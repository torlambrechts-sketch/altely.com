"use client";
import Link from "next/link";
import { useActionState } from "react";
import { Field, TextInput } from "../Field";
import { Button } from "../Button";
import { signIn, signUp, requestReset, resetPassword, acceptInvite, type AuthState } from "@/lib/db/authActions";
import { fill } from "@/lib/domain/format";

type T = Record<string, string>;

/** Centered card used by every sign-in, sign-up, reset and invite screen. */
export function AuthCard({ t, title, sub, children, footer }: { t: T; title: string; sub: string; children: React.ReactNode; footer: React.ReactNode }) {
  return (
    <main className="grid min-h-[calc(100vh-var(--size-topbar))] place-items-center bg-page px-6 py-16">
      <div className="w-full max-w-(--size-card) rounded-panel border border-line bg-surface p-8 shadow-pop">
        <h1 className="m-0 text-xl font-bold text-fg">{title}</h1>
        <p className="m-0 mt-2 text-base text-fg-2">{sub}</p>
        <div className="mt-6">{children}</div>
        <p className="m-0 mt-6 text-center text-sm text-fg-2">{footer}</p>
      </div>
      <span className="sr-only">{t["auth.secure"]}</span>
    </main>
  );
}

const Err = ({ e }: { e?: string }) => (e ? <p role="alert" className="m-0 rounded-control px-3 py-2 text-sm" style={{ background: "var(--st-off-bg)", color: "var(--st-off-tx)" }}>{e}</p> : null);

export function SignInForm({ t, next, sso, ssoFailed }: { t: T; next: string; sso?: boolean; ssoFailed?: boolean }) {
  const [s, action, pending] = useActionState<AuthState, FormData>(signIn, {});
  return (
    <AuthCard t={t} title={t["auth.signInTitle"] ?? ""} sub={t["auth.signInSub"] ?? ""}
      footer={<>{t["auth.noAccount"]} <Link href="/sign-up" className="font-semibold text-accent hover:underline">{t["auth.createAccount"]}</Link></>}>
      <form action={action} className="flex flex-col gap-4">
        <input type="hidden" name="next" value={next} />
        <Field label={t["auth.email"] ?? ""}><TextInput name="email" type="email" autoComplete="email" required defaultValue={s.values?.email} autoFocus /></Field>
        <Field label={t["auth.password"] ?? ""}><TextInput name="password" type="password" autoComplete="current-password" required /></Field>
        <Link href="/forgot-password" className="-mt-2 self-end text-sm font-semibold text-accent hover:underline">{t["auth.forgot"]}</Link>
        <Err e={s.error ?? (ssoFailed ? t["auth.err.sso"] : undefined)} />
        <Button variant="primary" size="lg" type="submit" disabled={pending}>{t["auth.signIn"]}</Button>
        {sso && <a href={`/auth/sso/start?next=${encodeURIComponent(next)}`} className="self-center text-sm font-semibold text-accent hover:underline">{t["auth.sso"]}</a>}
      </form>
    </AuthCard>
  );
}

export function SignUpForm({ t }: { t: T }) {
  const [s, action, pending] = useActionState<AuthState, FormData>(signUp, {});
  return (
    <AuthCard t={t} title={t["auth.signUpTitle"] ?? ""} sub={t["auth.signUpSub"] ?? ""}
      footer={<>{t["auth.haveAccount"]} <Link href="/sign-in" className="font-semibold text-accent hover:underline">{t["auth.signIn"]}</Link></>}>
      <form action={action} className="flex flex-col gap-4">
        <Field label={t["auth.name"] ?? ""}><TextInput name="name" autoComplete="name" required defaultValue={s.values?.name} autoFocus /></Field>
        <Field label={t["auth.workEmail"] ?? ""}><TextInput name="email" type="email" autoComplete="email" required defaultValue={s.values?.email} /></Field>
        <Field label={t["auth.password"] ?? ""}><TextInput name="password" type="password" autoComplete="new-password" required aria-describedby="pw-hint" /></Field>
        <p id="pw-hint" className="-mt-2 m-0 text-sm text-fg-muted">{fill(t["auth.passwordHint"] ?? "", { n: 8 })}</p>
        <Field label={t["auth.org"] ?? ""}><TextInput name="org" autoComplete="organization" required defaultValue={s.values?.org} /></Field>
        <Err e={s.error} />
        <Button variant="primary" size="lg" type="submit" disabled={pending}>{t["auth.createAccount"]}</Button>
      </form>
    </AuthCard>
  );
}

const Ok = ({ m }: { m?: string }) => (m ? <p role="status" className="m-0 rounded-control px-3 py-2 text-sm" style={{ background: "var(--st-on-bg)", color: "var(--st-on-tx)" }}>{m}</p> : null);

export function ForgotForm({ t }: { t: T }) {
  const [s, action, pending] = useActionState<AuthState, FormData>(requestReset, {});
  return (
    <AuthCard t={t} title={t["auth.forgotTitle"] ?? ""} sub={t["auth.forgotSub"] ?? ""} footer={<Link href="/sign-in" className="font-semibold text-accent hover:underline">{t["auth.backToSignIn"]}</Link>}>
      {s.done ? <Ok m={fill(t["auth.resetSent"] ?? "", { email: s.values?.email ?? "" })} /> : (
        <form action={action} className="flex flex-col gap-4">
          <Field label={t["auth.email"] ?? ""}><TextInput name="email" type="email" autoComplete="email" required defaultValue={s.values?.email} autoFocus /></Field>
          <Err e={s.error} />
          <Button variant="primary" size="lg" type="submit" disabled={pending}>{t["auth.sendReset"]}</Button>
        </form>
      )}
    </AuthCard>
  );
}

export function ResetForm({ t, token, valid }: { t: T; token: string; valid: boolean }) {
  const [s, action, pending] = useActionState<AuthState, FormData>(resetPassword, {});
  return (
    <AuthCard t={t} title={t["auth.resetTitle"] ?? ""} sub={t["auth.resetSub"] ?? ""} footer={<Link href="/forgot-password" className="font-semibold text-accent hover:underline">{t["auth.newLink"]}</Link>}>
      {!valid ? <Err e={t["auth.err.link"]} /> : (
        <form action={action} className="flex flex-col gap-4">
          <input type="hidden" name="token" value={token} />
          <Field label={t["auth.newPassword"] ?? ""}><TextInput name="password" type="password" autoComplete="new-password" required autoFocus /></Field>
          <p className="-mt-2 m-0 text-sm text-fg-muted">{fill(t["auth.passwordHint"] ?? "", { n: 8 })}</p>
          <Err e={s.error} />
          <Button variant="primary" size="lg" type="submit" disabled={pending}>{t["auth.savePassword"]}</Button>
        </form>
      )}
    </AuthCard>
  );
}

export function InviteForm({ t, token, invite }: { t: T; token: string; invite: { org: string; email: string; name: string; hasAccount: boolean } | null }) {
  const [s, action, pending] = useActionState<AuthState, FormData>(acceptInvite, {});
  if (!invite) return <AuthCard t={t} title={t["auth.inviteTitleBad"] ?? ""} sub="" footer={<Link href="/sign-in" className="font-semibold text-accent hover:underline">{t["auth.backToSignIn"]}</Link>}><Err e={t["auth.err.link"]} /></AuthCard>;
  return (
    <AuthCard t={t} title={fill(t["auth.inviteTitle"] ?? "", { org: invite.org })} sub={fill(t[invite.hasAccount ? "auth.inviteSubExisting" : "auth.inviteSub"] ?? "", { email: invite.email })} footer={null}>
      <form action={action} className="flex flex-col gap-4">
        <input type="hidden" name="token" value={token} />
        {!invite.hasAccount && <Field label={t["auth.name"] ?? ""}><TextInput name="name" autoComplete="name" required defaultValue={s.values?.name ?? invite.name} /></Field>}
        <Field label={t[invite.hasAccount ? "auth.password" : "auth.choosePassword"] ?? ""}><TextInput name="password" type="password" autoComplete={invite.hasAccount ? "current-password" : "new-password"} required autoFocus={invite.hasAccount} /></Field>
        {!invite.hasAccount && <p className="-mt-2 m-0 text-sm text-fg-muted">{fill(t["auth.passwordHint"] ?? "", { n: 8 })}</p>}
        <Err e={s.error} />
        <Button variant="primary" size="lg" type="submit" disabled={pending}>{fill(t["auth.join"] ?? "", { org: invite.org })}</Button>
      </form>
    </AuthCard>
  );
}
