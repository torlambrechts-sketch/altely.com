# Go-live checklist

## Environment (Vercel → Settings → Environment Variables, Production and Preview)
- [ ] `TURSO_DATABASE_URL` (libsql:// or https:// URL of the EU database) and `TURSO_AUTH_TOKEN`
- [ ] `UNDO_SECRET`: a long random string (signs undo tokens)
- [ ] `BREVO_API_KEY`, `EMAIL_FROM` (a sender verified in Brevo), `EMAIL_FROM_NAME`
- [ ] `APP_URL`: the production URL, used in email links
- [ ] Not `EMAIL_OUTBOX` (test only)

## Database
- [ ] `npm run db:migrate` against production (Turso)
- [ ] `npm run db:seed` seeds product data (navigation, UI text, roles, framework packs, plans) **and replaces the demo org**. To keep the demo org as it is, seed only once.
- [ ] `/api/health` returns `ok: true`

## Domain and email
- [ ] Custom domain on Vercel (production branch `main`)
- [ ] Brevo: domain authenticated (SPF, DKIM, DMARC) so mail is not marked as spam
- [ ] `npm run email:test -- you@example.com` arrives
- [ ] Sign up, verify email, reset password and accept an invite on the production domain (acceptance test, wave 9)

## Monitoring
- [ ] Server errors are logged as JSON lines `{"event":"betelos.error", …}` (`instrumentation.ts`); in Vercel, Logs, filter on `betelos.error`. Add a log drain or alert if you want notifications.
- [ ] An uptime check (e.g. Better Stack or UptimeRobot) on `/api/health`

## Backups
- [ ] Turso point-in-time restore is on for the production database (check the plan's retention)
- [ ] Logical backup: `npm run db:backup -- backups/` with the production env writes every table to a JSON file. Run it before every migration and keep copies outside the laptop.
- [ ] Restore drill: restore a Turso branch from a point in time and open `/api/health` against it

## Security
- [ ] Permissions audit read (`docs/permissions-audit.md`)
- [ ] `npm audit` reviewed
- [ ] GitHub default branch `main`, branch protection on

## Product
- [ ] Plans page shows the right plans; payment is not connected (decision: no billing provider yet)
- [ ] Microsoft sign-in: not built (skipped); hide or explain it on the website if it is mentioned
