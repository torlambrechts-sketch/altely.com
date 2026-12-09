"use client";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { PersonAvatar } from "./PersonAvatar";
import { useApp, useT } from "./Strings";
import { signInAs } from "@/lib/db/actions";
import { signOut } from "@/lib/db/authActions";

export type MenuPerson = { id: string; name: string; initials: string; color: string; title: string };

/** Avatar menu. Demo MVP: switch which person you are signed in as. */
export function PersonMenu({ me, people, isDemo }: { me: MenuPerson; people: MenuPerson[]; isDemo: boolean }) {
  const t = useT();
  const { slug } = useApp();
  const [, start] = useTransition();
  const router = useRouter();
  return (
    <Dropdown.Root>
      <Dropdown.Trigger className="rounded-full outline-offset-2" aria-label={`${me.initials} · ${t("app.signedInAs")} ${me.name}`}>
        <PersonAvatar initials={me.initials} color="var(--accent)" size={40} />
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content align="end" sideOffset={8} className="z-50 max-h-[70vh] w-65 overflow-y-auto rounded-box border border-line bg-surface p-2 shadow-pop">
          <div className="px-3 py-2 text-sm text-fg-muted">{t("app.signedInAs")} <b className="text-fg">{me.name}</b></div>
          {!isDemo && <Dropdown.Item onSelect={() => start(async () => { await signOut(); })} className="cursor-pointer rounded-control px-3 py-2 text-sm font-semibold text-accent outline-none data-[highlighted]:bg-soft">{t("auth.signOut")}</Dropdown.Item>}
          {isDemo && <Dropdown.Label className="kicker px-3 pb-1 pt-2">{t("app.switchPerson")}</Dropdown.Label>}
          {isDemo && people.map((p) => (
            <Dropdown.Item key={p.id} onSelect={() => start(async () => { await signInAs(slug, p.id); router.refresh(); })} className="flex cursor-pointer items-center gap-2 rounded-control px-3 py-2 outline-none data-[highlighted]:bg-soft">
              <PersonAvatar initials={p.initials} color={p.color} size={24} />
              <span className="flex flex-col"><span className="text-sm text-fg">{p.name}</span><span className="text-xs text-fg-muted">{p.title}</span></span>
            </Dropdown.Item>
          ))}
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}
