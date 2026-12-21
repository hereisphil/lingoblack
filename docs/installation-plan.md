# Installation plan

How to install LingoBlack, one step at a time. You do not need to be a developer. You copy a command, paste it, and check that you see what this page says you should see.

Last checked: 2026-12-16, on a Mac, from a fresh download of this repository.

## Which part do you need?

| You want to | Do this | You need |
| --- | --- | --- |
| **See LingoBlack** | Open [lingoblack.com](https://lingoblack.com/). Nothing to install. Browsing courses is free and open. To make an account, ask Phillip for an invite code | A web browser |
| **Run your own copy on your computer** | [Part 1](#part-1-run-it-on-your-computer) | A Mac or a Windows PC, and an internet connection |
| **Put your own copy on the internet** | Part 1 first, then [Part 2](#part-2-put-it-on-the-internet) | A free Cloudflare account |

To check the project or grade it, Part 1 is enough. It gives you the whole product: the website, the server behind it, and a database with both courses.

## Words you will see

| Word | What it means |
| --- | --- |
| **Terminal** | A window where you type commands. It is called Terminal on a Mac and PowerShell on Windows |
| **Command** | One line of text you paste into the terminal, then run by pressing Enter |
| **Folder** | In this plan, "the LingoBlack folder" is the one you download in step 3. Every command runs from inside it |
| **Database** | Where LingoBlack keeps courses, accounts and progress. On your computer it is a file that the setup makes for you |
| **Invite code** | LingoBlack is invite-only, so every new account needs a code. You will make your own |

---

## Part 1: run it on your computer

You will install two free programs, download LingoBlack, and run seven commands. Leave about 2 GB of free disk space.

**How to run a command:** click the copy button on the gray box, click in the terminal, paste, and press Enter. Wait until the terminal shows a new empty line before you run the next one. A few commands print a lot of text. That is normal.

### Step 1. Install Node.js

Node.js runs the code on your computer.

1. Open [nodejs.org/en/download](https://nodejs.org/en/download).
2. Choose version **26** (marked **LTS**) and download the installer for your computer.
3. Open the file you downloaded, and accept the suggested options.

### Step 2. Install Bun

Bun downloads the pieces LingoBlack is built from, and starts it.

1. Open the terminal.
   - **Mac:** press Command and Space together, type `Terminal`, and press Enter.
   - **Windows:** open the Start menu, type `PowerShell`, and press Enter.
2. Run the command for your computer.

   **Mac:**

   ```bash
   curl -fsSL https://bun.com/install | bash -s "bun-v1.3.13"
   ```

   **Windows:**

   ```powershell
   iex "& {$(irm https://bun.com/install.ps1)} -Version 1.3.13"
   ```

3. **Close the terminal and open a new one.** The old window does not know about the new programs yet.
4. Check both programs:

   ```bash
   node --version
   ```

   ```bash
   bun --version
   ```

**You should see** a number that starts with `v26`, then `1.3.13`.

### Step 3. Download LingoBlack

1. Download **[the ZIP file](https://github.com/hereisphil/lingoblack/archive/refs/heads/main.zip)**. It is about 20 MB.
2. Open it to unpack it. On Windows, right-click it and choose **Extract All**.
3. Move the folder named `lingoblack-main` to your Desktop. On Windows, there may be a second folder with the same name inside the first. Use the inner one, which has a file named `README.md` in it.

### Step 4. Open the folder in the terminal

- **Mac:** type `cd` and one space in the terminal. Drag the `lingoblack-main` folder from the Desktop into the terminal window. Press Enter.
- **Windows:** open the `lingoblack-main` folder. Click the address bar at the top, type `powershell`, and press Enter.

Check that you are in the right place:

```bash
node -e "console.log(require('fs').existsSync('turbo.json') ? 'Right folder' : 'Wrong folder')"
```

**You should see** `Right folder`. If you see `Wrong folder`, do this step again.

### Step 5. Install the pieces

```bash
bun install --ignore-scripts
```

**You should see** a list that ends with `packages installed`. This is the biggest download, so it takes the longest.

### Step 6. Make your private key

LingoBlack signs each visitor's session with a private key. This command makes a random one and saves it in the right place:

```bash
node -e "require('fs').writeFileSync('apps/api/.dev.vars','BETTER_AUTH_SECRET='+require('crypto').randomBytes(32).toString('base64')+'\n')"
```

**You should see** nothing at all. No message means it worked.

### Step 7. Make the database and add the courses

Run these three, one at a time.

Make the database:

```bash
bun run --cwd apps/api db:setup
```

It asks `Your database may not be available to serve requests during the migration, continue?`. Press **Y**, then Enter if it is still waiting. **You should see** a list of files with check marks, then `commands executed successfully`.

Add the Spanish course:

```bash
bun run --cwd apps/api db:import-course courses/spanish-starter.json
```

**You should see** `Imported Spanish Starter into local.`

Add the French course:

```bash
bun run --cwd apps/api db:import-course courses/french-starter.json
```

**You should see** `Imported French Starter into local.`

### Step 8. Make yourself an invite code

```bash
bun run --cwd apps/api db:create-invites --count 1
```

**You should see** a code, then a link that starts with `http://localhost:5173/signup?invite=`. **Copy the whole link** and keep it. It is shown only once. If you lose it, run the command again for a new one.

### Step 9. Start LingoBlack

```bash
bun run dev
```

**You should see** many lines, and among them `Local: http://localhost:5173/` and `Ready on http://localhost:8787`. A yellow warning about `GOOGLE_CLIENT_ID` is fine. It only means the "Continue with Google" button is off.

**Leave this window open.** LingoBlack runs for as long as it is open.

### Step 10. Make an account and study

1. Open the invite link from step 8 in your browser.
2. Choose **Spanish Starter**, then **Start learning**.
3. Fill in the form. Any email address works, because no email is really sent. The password needs at least 8 characters, with a capital letter, a lowercase letter and a symbol.
4. Choose **Create account**. The page says **Check your inbox**.

On your computer, LingoBlack saves the email to a file instead of sending it. To get the link from it:

5. Open a **second** terminal window, and open the LingoBlack folder in it as you did in step 4.
6. Run this while the first window is still running:

   ```bash
   node -e "const f=require('fs'),d='apps/api/.wrangler/tmp/email/';console.log(f.readdirSync(d,{recursive:true}).filter(n=>n.endsWith('.txt')).sort((a,b)=>f.statSync(d+a).mtimeMs-f.statSync(d+b).mtimeMs).map(n=>f.readFileSync(d+n,'utf8').match(/http\S+verify-email\S+/)).filter(Boolean).pop()[0])"
   ```

7. Copy the link it prints and open it in your browser.

**You should see** your first Spanish word, **hola**. LingoBlack is installed.

Two small badges in the corners, **Previews** and **TanStack Router**, are tools for developers. They are not on the real site.

### Stop it, and start it again

- **Stop:** click the terminal window that is running LingoBlack, and press Control and C together.
- **Start again later:** do step 4, then step 9. Your account and your progress are still there.

### Start over, or remove it

- **Start over with an empty database:** stop LingoBlack, delete the folder `apps/api/.wrangler`, and repeat steps 7 to 10. The name starts with a dot, so it is hidden. On a Mac, press Command, Shift and the period key in Finder to see it.
- **Remove it:** stop LingoBlack and delete the `lingoblack-main` folder. Everything is inside it, the database included.

### If something goes wrong

| What you see | What to do |
| --- | --- |
| `command not found: bun`, or `bun is not recognized` | Close the terminal, open a new one and try again. If it stays, repeat step 2 |
| `fatal: not a git repository`, then `prepare script … exited with 1` | The end of the command in step 5 was left out. Run `bun install --ignore-scripts` |
| `Script not found`, or `No such file or directory` | The terminal is in the wrong folder. Repeat step 4 |
| `Port 5173 is already in use`, or the address in the terminal ends in another number | LingoBlack is already running in another window. Stop that one first |
| The page opens, but there are no courses, or it says something went wrong | The server has not started yet, or the database is missing. Wait a few seconds and reload. If it stays, stop LingoBlack, repeat step 7 and start it again |
| The sign-up page says the invite code does not work | Each code makes one account. Make another with step 8 |
| Step 10's command prints an error | There is no saved email to read. They are deleted when LingoBlack stops. Start it, choose **Send a new link** on the page, and run the command again |
| `Check your inbox` again when you sign in | That account was never confirmed. Follow step 10 from number 5 |
| Yellow text about `cf`, the Cloudflare CLI, or "update available" | Nothing. These are suggestions from the tools, and LingoBlack does not need them |

Windows was not tested. The commands were written to work in both, and the tools support Windows 10 (version 1809) and later. If one fails there, please [open an issue](https://github.com/hereisphil/lingoblack/issues/new/choose).

---

## Part 2: put it on the internet

This puts **your own copy** on **your own** Cloudflare account, at an address such as `lingoblack.your-name.workers.dev`. It does not touch lingoblack.com.

**Read this first**

- **LingoBlack runs on Cloudflare only.** It is not a set of files for an ordinary web host, and it cannot run on shared hosting with PHP or Apache. It needs Cloudflare Workers (the server) and D1 (the database).
- **The free plan is enough.** It allows 100,000 requests a day.
- **Finish Part 1 first.** Part 2 uses the same folder and the same programs. Stop LingoBlack before you start.
- **What was checked.** The edits below were built and packed for Cloudflare on 2026-12-16, without uploading them. The order comes from the day lingoblack.com itself was set up ([the record](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/rebranding/plan.md)). Nobody has yet done all of Part 2 on a second account.

### Step 1. Open a Cloudflare account and connect to it

1. Make a free account at [dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up), and confirm your email.
2. In the dashboard, open **Workers & Pages**. Find **Your subdomain**. It looks like `your-name.workers.dev`. If there is none yet, Cloudflare asks you to choose one. **Write it down.**
3. In the terminal, in the LingoBlack folder, run:

   ```bash
   bun run wrangler login
   ```

   Your browser opens. Choose **Allow**.

**You should see** `Successfully logged in`.

### Step 2. Make the online database

```bash
bun run wrangler d1 create lingoblack-production
```

If it offers to add the database to your configuration, answer **no**. You will do it by hand in the next step.

**You should see** a `database_id`, a long code with dashes. **Copy it.**

### Step 3. Change two settings files

Open each file in a plain text editor (TextEdit on a Mac, Notepad on Windows). Change only what is listed, keep the quotation marks and commas, and save.

**File 1: `apps/api/wrangler.jsonc`.** Find the part that starts with `"production": {`, near the end. Everything you change is below that line.

| Find | Change it to |
| --- | --- |
| `"BETTER_AUTH_URL": "https://lingoblack.com",` | `"BETTER_AUTH_URL": "https://lingoblack.your-name.workers.dev",` with your subdomain from step 1 |
| `"database_id": "14ca7463-b155-44be-9a7b-226b6bb57124",` | The same line, with your own `database_id` from step 2 |
| The block that starts with `"send_email": [` and ends with `],` | Delete the whole block. It sends from lingoblack.com's address, which is not yours |

**File 2: `wrangler.jsonc`**, in the main folder.

| Find | Change it to |
| --- | --- |
| `"routes": [{ "pattern": "lingoblack.com", "custom_domain": true }],` | Delete this line |
| `"workers_dev": false,` (the line right after it) | `"workers_dev": true,` |

### Step 4. Give the server its private key

Make a new key. Do not reuse the one from Part 1:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Copy what it prints. Then run:

```bash
bun run --cwd apps/api wrangler secret put BETTER_AUTH_SECRET --env production
```

Paste the key when it asks for the value. Nothing shows while you paste. Press Enter. If it asks to create a new Worker, answer **yes**.

**Keep the key in a password manager.** Cloudflare never shows it again.

### Step 5. Set up the database and the server

Run these in order. Each must finish without a red error before you run the next.

1. Make the tables. Answer **yes** when it asks:

   ```bash
   bun run --cwd apps/api db:migrate:production
   ```

2. Put the server online:

   ```bash
   bun run --cwd apps/api deploy:production
   ```

3. Add the two courses:

   ```bash
   bun run --cwd apps/api db:import-course courses/spanish-starter.json --target production --yes
   ```

   ```bash
   bun run --cwd apps/api db:import-course courses/french-starter.json --target production --yes
   ```

### Step 6. Put the website online

```bash
bun run deploy:prod
```

**You should see** `Deployed lingoblack`, and your address under it.

### Step 7. Check it

| Open | You should see |
| --- | --- |
| `https://lingoblack.your-name.workers.dev/api/health` | `{"status":"ok"}` |
| `https://lingoblack.your-name.workers.dev/courses` | Spanish Starter and French Starter |

Then make an invite code for the online copy, and open the link it prints:

```bash
bun run --cwd apps/api db:create-invites --count 1 --target production --yes
```

Make an account and study a word. Your online copy sends no emails, so there is nothing to confirm.

### What your copy leaves out

| Not included | Why, and how to add it |
| --- | --- |
| Emails (confirm an address, reset a password) | They need Cloudflare's paid plan and your own domain. See "Account emails" in [security.md](./security.md) |
| Continue with Google | It needs your own Google keys. See "Google sign-in" in [the API's README](../apps/api/README.md#google-sign-in-107) |
| The learners on lingoblack.com | Their accounts and progress are private, so they are never in this repository |
| Your own domain | Add it to your Cloudflare account first. Then put the `routes` line back with your domain in it, set `workers_dev` to `false`, change `BETTER_AUTH_URL` to match, and run step 5's second command and step 6 again |

### If something goes wrong online

The exact words may differ a little.

| What you see | What to do |
| --- | --- |
| `Authentication error`, or `not authorized` | Run `bun run wrangler login` again, and check that it is the right account |
| `required secrets` are missing | Step 4 did not finish. Repeat it, then go on |
| `Couldn't find a D1 DB` | The `database_id` in file 1 does not match step 2 |
| `Could not resolve service binding`, or a message that `lingoblack-api-production` does not exist | The website went up before the server. Do step 5, then step 6 |
| The site opens, but nobody can sign in or sign up | `BETTER_AUTH_URL` in file 1 is not exactly the address in your browser. Fix it, then repeat the second command of step 5. It starts with `https://` and has no `/` at the end |
| An error about the settings file, with a line number | A comma or a quotation mark was lost while editing. Compare the line with the table in step 3 |

### Take it down

In the Cloudflare dashboard, open **Workers & Pages** and delete `lingoblack`, then `lingoblack-api-production`. Then open **D1** and delete `lingoblack-production`. Deleting the database deletes every account in it, and cannot be undone.

---

## Next

- Keeping the site healthy once it runs: the [maintenance plan](./maintenance-plan.md).
- The same setup for developers, with git and the checks: [Getting started](../README.md#getting-started).
