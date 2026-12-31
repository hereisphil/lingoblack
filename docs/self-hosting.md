# Self-hosting

How to run your own copy of LingoBlack on your own Cloudflare account. It assumes you already have it running locally ([Getting started](../README.md#getting-started)) and know your way around Wrangler.

Your copy is separate from lingoblack.com: its own Workers, its own database, its own accounts. Nobody's data comes with it.

The code is MIT, so you may run, change and ship it. The name LingoBlack, the black diamond mark and Klopo are not included: a public copy needs its own. [NOTICE.md](../NOTICE.md) lists what is under which license.

## What it runs on

LingoBlack is Cloudflare-only. Nothing here is a static site or a Node server you can put elsewhere without porting it.

| Piece | Cloudflare product | Name in this repository |
| --- | --- | --- |
| The gate: serves the web app's assets, sets security headers, forwards `/api/*` | Workers, with static assets | `lingoblack` (`apps/gate/wrangler.jsonc`) |
| The API: Hono, Better Auth, the nightly cleanup cron | Workers | `lingoblack-api-production` (`apps/api/wrangler.jsonc`, env `production`) |
| The database | D1 | `lingoblack-production` |

The gate reaches the API through a service binding, so the API has no public address of its own. **Workers Free is enough** (100,000 requests a day), with one exception: account emails. See [What your copy leaves out](#what-your-copy-leaves-out).

Staging is the same shape with `-staging` names, plus a password on the gate (`BASIC_AUTH_USER`, `BASIC_AUTH_PASS`). Set it up the same way with `--env staging` if you want one. The steps below are for production only.

## 1. Log in and create the database

```bash
bunx wrangler login
bunx wrangler d1 create lingoblack-production
```

Decline the offer to add the database to your config, and copy the `database_id` it prints. Note your `workers.dev` subdomain (dashboard, **Workers & Pages**). The examples use `you.workers.dev`.

## 2. Point the config at your account

**`apps/api/wrangler.jsonc`**, in `env.production`:

| Key | Change |
| --- | --- |
| `vars.BETTER_AUTH_URL` | `https://lingoblack.you.workers.dev`: the exact origin learners will use, with no trailing slash. Sign-in fails on any other origin |
| `d1_databases[0].database_id` | Your id from step 1 |
| `send_email` | Delete the block. It sends from `no-reply@lingoblack.com` and `phil@lingoblack.com`, which your account can't use. `ACCOUNT_EMAILS` is already `"off"` in production, so nothing sends mail |

**`apps/gate/wrangler.jsonc`** (the gate):

| Key | Change |
| --- | --- |
| `routes` | Delete the `lingoblack.com` custom domain |
| `workers_dev` | `true` |

Keep the Worker and database names, or change them everywhere they appear: the `services` binding in the root config, the `db:*` scripts in `apps/api/package.json`, `apps/api/src/scripts/d1.ts`, and both deploy workflows.

## 3. Set the secrets

| Secret | Worker | Required | What it is |
| --- | --- | --- | --- |
| `BETTER_AUTH_SECRET` | API, `--env production` | Yes | Signs sessions. 32 random bytes, base64. Its own value, never the local or staging one |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | API, `--env production` | No | "Continue with Google". Without them the button is off. See [the API's README](../apps/api/README.md#google-sign-in-107) |
| `BASIC_AUTH_USER`, `BASIC_AUTH_PASS` | Gate, `--env staging` | Staging only | The staging password |

```bash
openssl rand -base64 32
bunx wrangler secret put BETTER_AUTH_SECRET --env production --cwd apps/api
```

`secret put` on a Worker that doesn't exist yet creates it, which is fine. Keep the value in a password manager: Cloudflare never shows it again. Losing it only signs everyone out, because passwords are hashed without it.

## 4. Deploy, in this order

The order matters: the schema before the code that reads it, and the API before the gate, whose service binding needs it.

```bash
cd apps/api
bun run db:migrate:production    # D1 migrations
bun run deploy:production        # lingoblack-api-production
cd ../..
bun run deploy:prod              # builds every workspace, deploys the gate with the web app
```

Then load the courses. Deploys never import them:

```bash
cd apps/api
bun run db:import-course courses/spanish-starter.json --target production --yes
bun run db:import-course courses/french-starter.json --target production --yes
```

## 5. Check it, and make the first account

| Open | Expect |
| --- | --- |
| `https://lingoblack.you.workers.dev/api/health` | `{"status":"ok"}` |
| `https://lingoblack.you.workers.dev/courses` | Spanish Starter and French Starter |

Sign-up is invite-only. From `apps/api`:

```bash
bun run db:create-invites --count 1 --target production --yes
```

Open the link it prints, sign up and study a word. With emails off there is nothing to confirm.

## Deploying from GitHub Actions

`staging.yml` and `production.yml` do the same work as section 4 on a push to `stage` and `main`, split in two jobs: one builds the web app with no secret, and one holds the token and runs the three Wrangler commands on the files the first handed over ([security.md](./security.md)). In a fork they need:

| Where | Name | What |
| --- | --- | --- |
| Repository secret | `CLOUDFLARE_API_TOKEN` | A token with **Workers Scripts: Edit** and **D1: Edit**. Add **Workers Routes: Edit** on your zone if the gate has a custom domain |
| Repository variable | `VITE_POSTHOG_KEY` | Optional. Your PostHog project key, built into production only. Without it the app sends no analytics. To make the API forward analytics for that project only, also run `bunx wrangler secret put POSTHOG_PROJECT_KEY --env production` in `apps/api` with the same key |

If the token can reach more than one Cloudflare account, also set `CLOUDFLARE_ACCOUNT_ID` in the deploy steps' `env`.

`production.yml` has a third job, `tell-search-engines`, that tells the IndexNow search engines which of lingoblack.com's pages changed. It runs only in `hereisphil/lingoblack`, so your deploy skips it. To use it for your own site, put your own key in `apps/web/public/indexnow-key.txt`, change `ORIGIN` in `scripts/indexnow.ts` and the repository name in the job's `if:`.

## What your copy leaves out

| Not included | How to add it |
| --- | --- |
| Account emails (confirm an address, reset a password) | Cloudflare Email Service needs Workers Paid and a domain on your account. Put `send_email` back with your sender address and set `ACCOUNT_EMAILS` to `"on"`. See "Account emails" in [security.md](./security.md) |
| A custom domain | Add the domain to your account. Put the gate's `routes` back with it, set `workers_dev` to `false`, change `BETTER_AUTH_URL` to match, and deploy the API and the gate again. Turn on **Always Use HTTPS** for the zone: a custom domain doesn't force it |
| lingoblack.com's learners | Their accounts and progress are private and never in this repository |

## When something fails

| Symptom | Cause |
| --- | --- |
| `Couldn't find a D1 DB` | `database_id` in `env.production` doesn't match step 1 |
| `Could not resolve service binding`, or `lingoblack-api-production` does not exist | The gate went up before the API. Run `deploy:production`, then `deploy:prod` |
| `required secrets` are missing | `BETTER_AUTH_SECRET` isn't set on the production API Worker |
| The site loads, but sign-in and sign-up fail | `BETTER_AUTH_URL` isn't exactly the origin in the address bar. Fix it and redeploy the API |
| `no such table` after a deploy | Migrations didn't run. `bun run db:migrate:production`, from `apps/api` |

## Running it

Backups, restores, course updates and what to watch are in the [maintenance plan](./maintenance-plan.md), written for lingoblack.com but true of any copy.

To take a copy down, delete the `lingoblack` and `lingoblack-api-production` Workers, then the `lingoblack-production` database. Deleting the database deletes every account in it, and it can't be undone. Export it first if you might want it back (maintenance plan, 6.3).
