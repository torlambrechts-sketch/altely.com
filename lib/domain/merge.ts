// AC20: two people edit an objective's description at once: both changes are kept.
/**
 * Three-way merge by line. `base` is what the editor started from, `mine` what they save, `theirs` what is stored now.
 * Unchanged on one side → the other side wins. Changed on both → keep theirs, drop lines mine removed (that theirs did not add),
 * and add the lines mine added that theirs does not have, after the line they followed.
 */
export function mergeText(base: string, mine: string, theirs: string): { text: string; merged: boolean } {
  if (theirs === base || theirs === mine) return { text: mine, merged: false };
  if (mine === base) return { text: theirs, merged: false };
  const b = base.split("\n"), m = mine.split("\n"), t = theirs.split("\n");
  const removed = new Set(b.filter((l) => !m.includes(l)));
  const out = t.filter((l) => !removed.has(l) || !b.includes(l));
  m.forEach((l, i) => {
    if (b.includes(l) || out.includes(l)) return;
    const prev = m.slice(0, i).reverse().find((x) => out.includes(x));
    out.splice(prev === undefined ? 0 : out.indexOf(prev) + 1, 0, l);
  });
  return { text: out.join("\n"), merged: true };
}
