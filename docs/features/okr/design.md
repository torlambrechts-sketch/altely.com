<!-- Generated from the Altely OKR spec document; edit the document, not this file. -->

# OKR feature: design

Data model, calculations and business rules. Shared entities and tenancy rules are platform-wide.

Nine tables hold the OKR module, and one append-only event table records every change; progress, status and scores are always derived from the stored values, never typed in.

## Objects

| Table | Key fields | Relations |
| --- | --- | --- |
| `okr_cycle` | id, org\_id, name, type (annual/quarter/custom), start\_date, end\_date, planning\_opens, close\_date, state | has many objectives |
| `objective` | id, cycle\_id, unit\_type, unit\_id, owner\_id, title, description, type (committed/aspirational), visibility, approval\_state, weight, tags, origin\_objective\_id, deleted\_at | belongs to cycle and unit; has many key results |
| `objective_link` | objective\_id, target\_type (objective/priority/must\_win), target\_id | many-to-many "supports" |
| `key_result` | id, objective\_id, owner\_id, title, metric\_type, direction, baseline, target, range\_low, range\_high, unit, weight, due\_date, progress\_source, cadence, current\_value, current\_confidence, status\_override, override\_reason, override\_until | belongs to objective |
| `kr_link` | key\_result\_id, target\_type (initiative/priority/workspace/sprint/task), target\_id | at least one initiative or priority link required |
| `kr_contributor` | key\_result\_id, user\_id or team\_id, share\_pct | shared key results |
| `checkin` | id, key\_result\_id, author\_id, value, confidence, note, blocker, effective\_date, entered\_at, source, skipped\_reason | belongs to key result |
| `dependency` | id, from\_kr\_id, to\_unit\_id, owner\_id, description, due\_date, state, decline\_reason | between teams |
| `review` | id, cycle\_id, scope\_type, scope\_id, kind (mid/close), summary, state, published\_at; child rows per OKR: score, worked, not\_worked, learned, decision | per scope |
| `okr_event` | id, org\_id, actor\_id, occurred\_at, object\_type, object\_id, field, value\_before, value\_after, source, reason | append-only |

## Progress formulas

Increase or decrease key results (clamped to 0–1):

```latex
p = \min\left(1, \max\left(0, \frac{v - b}{t - b}\right)\right)
```

where *v* is the current value, *b* the baseline and *t* the target; the same formula works for decrease because *t − b* is negative.

- **Stay above / stay below:** progress is 1 while the latest value is on the right side of the threshold, else 0; status follows the last 2 check-ins.
- **Within range:** 1 inside the range; outside it, progress falls off linearly to 0 at a distance equal to the range width.
- **Milestone:** 0 or 1.
- **Child key results:** weighted average of the children's progress.
- **Initiatives source:** share of linked initiative milestones done, weighted by milestone weight.

Objective progress is the weighted average of its key results:

```latex
P = \frac{\sum_i w_i \, p_i}{\sum_i w_i}
```

## Expected progress and status

```latex
E(d) = \frac{d - d_{start}}{d_{due} - d_{start}}
```

| Status | Rule (gap = progress − expected, in points) |
| --- | --- |
| Not started | No check-in yet and the cycle is under 2 weeks old |
| On track | gap ≥ −10 |
| At risk | −25 ≤ gap < −10, or confidence ≤ 4 |
| Off track | gap < −25 |
| Done | progress = 100% |
| Stale (flag) | No check-in in 14 days |

- An owner override replaces the calculated status until the next check-in; the reason is required and stored as an event.
- Objective status = the worst status among its committed key results, unless overridden.
- Thresholds (10 and 25 points) are organisation settings.

## Scoring at close

- Default score = final progress, rounded to one decimal (0.0–1.0).
- Display bands: 0.0–0.3 red, 0.4–0.6 amber, 0.7–1.0 green. For aspirational OKRs 0.7 counts as success; for committed OKRs 1.0 is expected.
- **Confidence accuracy** per team = 1 minus the mean absolute difference between mid-cycle confidence / 10 and the final score.

## Business rules

1. A key result must link to at least one initiative or priority before its objective can leave Draft.
2. Team and department objectives must have a supports link (setting, on by default).
3. Baseline locks at the first check-in; target, due date, owner and weight changes after Active are logged with a reason; for committed OKRs they need approval.
4. Check-ins are append-only; a correction is a new check-in with the same effective date and "correction" source.
5. Everything is deletable by its editors; deletions are soft for 30 days and logged.
6. A closed cycle is read-only; only admins can reopen it, and the reopening is logged.
7. OKR scores are never exported to compensation or performance-review modules.

## History queries the event log must answer

- What was the value, status and confidence of any KR on any date?
- What changed between date A and date B, and who changed it?
- Which targets were changed in the cycle, by how much, and why?
- How many check-ins were due vs entered, per team and week?
