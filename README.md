# The National Standard School, Vehari

School office app: admissions, family-linked fees and yearly charges. Next.js with Neon Postgres.

## Setup

1. `npm install`
2. Put the Neon connection in `.env.local` (`neon env pull --profile school`) and the first login in `.env`. See `.env.example`.
3. `npm run db:migrate` applies new files from `migrations/` and creates the superadmin once. Running it again never resets the password.
4. `npm run dev`

## How fees work

- Every student belongs to a family, identified by the father's CNIC.
- Charges are per child. Payments are per family and clear the oldest dues first; anything extra is advance.
- The same monthly fee or yearly charge is never added twice to a student, even if it was waived.
- The school year runs April to March.

## Deploy to Cloudflare

Live at https://national-standard-school.abdullahwale.workers.dev

`npm run cf:deploy` builds and deploys. Run `npm run db:migrate` first if there is a new migration.

- `DATABASE_URL` is a Worker secret (`npx wrangler secret put DATABASE_URL`). Always build with `cf:build` or `cf:deploy`: they remove the `.env` values that OpenNext copies into the bundle.
- To test locally in the Workers runtime, put a Neon test branch's `DATABASE_URL` in `.dev.vars` and run `npm run cf:preview`.
