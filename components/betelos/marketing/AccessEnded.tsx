"use client";
import { useRouter } from "next/navigation";
import { AuthCard } from "./AuthForms";
import { Button } from "../Button";
import { leaveEndedPerson } from "@/lib/db/actions";
import { fill } from "@/lib/domain/format";

/** F13: shown when a person's access to an organisation has ended (e.g. a board member's link expired). The demo offers to go back to its default person. */
export function AccessEnded({ t, org, until, demo }: { t: Record<string, string>; org: string; until: string; demo: boolean }) {
  const router = useRouter();
  return (
    <AuthCard t={t} title={t["access.endedTitle"] ?? ""} sub={fill(t["access.endedSub"] ?? "", { date: until })} footer={t["access.endedHelp"]}>
      <div data-access-ended>{demo && <Button variant="primary" onClick={async () => { await leaveEndedPerson(org); router.push(`/${org}/home`); }}>{t["access.backToDemo"]}</Button>}</div>
    </AuthCard>
  );
}
