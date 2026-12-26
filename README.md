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
- Yearly charges can be spread over 1 to 12 months. Each installment is added with that month's fee. The office can change the total or months for a class or for one child.
- The school year runs April to March.

## How expenses work

- Daily expenses are written under a category. Categories can be added, renamed, or deleted while unused.
- A wrong entry is changed or cancelled, never deleted. Cancelled entries stay visible and are not counted.
- Teacher salaries are kept under Teachers and are not part of the expense totals.

## Pictures

- Students and teachers can have one optional picture. The browser makes it small before sending, and it is stored in the database (`student_photos`, `teacher_photos`).
- Pictures open only for logins that may see that student or teacher.

## Deploy to Cloudflare

Live at https://schoolmaangemnt.sadafabdullahwali.workers.dev

Every push to `main` is built and deployed by Cloudflare (Worker `schoolmaangemnt`). The build runs from the `postinstall` script there. Run `npm run db:migrate` first if there is a new migration. To deploy from this computer instead, run `npm run cf:deploy`.

- `DATABASE_URL` must be set on the Worker as a **Secret** (Settings, Variables and Secrets). Plain text variables are erased by the next deploy.
- `cf:build` removes the `.env` values that OpenNext copies into the bundle, so always build with it.
- To test in the Workers runtime, put a Neon test branch's `DATABASE_URL` in `.dev.vars` and run `npm run cf:preview`.
