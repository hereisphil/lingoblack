// Fails when a GitHub Actions job that can write could run package code (#183).
// A job with any `write` permission (or `write-all`) may not run a package
// manager (bun, bunx, npm, npx, pnpm, yarn), set one up, or check out the
// repository, whose scripts and hooks nobody has to run for it to be there.
// Such a job works through the API on files another job handed over, as
// dependency-update.yml's `publish` does. Every workflow names its permissions,
// so none depends on the repository's default.
// A job that names an environment or reads a secret may not run a build (#394).
// It installs without lifecycle scripts and runs Wrangler, nothing else.
// Two more ways in are refused (#401): a job that can write may not clone a
// repository or run a script file with an interpreter, and no workflow may
// start on `pull_request_target`, which runs with the base repository's token
// and secrets for a pull request anyone can open.
// Run with `bun run check:workflows` at the repository root; CI runs it in verify.yml.
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

type Permissions = string | Record<string, string> | undefined

type Step = {
  name?: string
  uses?: string
  run?: string
  "working-directory"?: string
}

type Job = {
  name?: string
  permissions?: Permissions
  steps?: Step[]
  uses?: string
  environment?: unknown
  defaults?: { run?: { "working-directory"?: string } }
}

type Triggers = string | string[] | Record<string, unknown> | undefined

type Workflow = {
  on?: Triggers
  permissions?: Permissions
  jobs?: Record<string, Job>
}

const directory =
  process.argv[2] ?? join(import.meta.dir, "..", ".github", "workflows")

// A command word, not text: `bun` inside quotes or Markdown backticks (the PR
// body in dependency-update.yml) doesn't count, nor does old-style `cmd`
// substitution, which these workflows don't use.
const packageManager = /(^|[\s;&|($])(bun|bunx|npm|npx|pnpm|yarn)(\s|$)/m
const forbiddenActions = [
  "actions/checkout@",
  "oven-sh/setup-bun@",
  "actions/setup-node@",
]

// Fetching a repository's files by hand, the checkout action's work.
const clone =
  /(^|[\s;&|($])(git\s+(clone|fetch|pull|submodule)|gh\s+repo\s+clone)(\s|$)/m
// An interpreter given a file to run: `bash scripts/x.sh`, `node ./x.mjs`,
// `bash "$file"`. `bash -c "…"` and a heredoc run text the workflow itself
// holds, so they pass, and so does the word in a sentence.
const scriptFile =
  /(^|[\s;&|($])(node|deno|bash|sh|zsh|python3?|ruby|perl)\s+["']?(\$|[\w.~-]*\/|[\w.-]+\.(sh|bash|zsh|js|mjs|cjs|ts|py|rb|pl)\b)/m

function triggers(on: Triggers): string[] {
  if (on === undefined) return []
  if (typeof on === "string") return [on]
  return Array.isArray(on) ? on : Object.keys(on)
}

function canWrite(permissions: Permissions): boolean {
  if (permissions === "write-all") return true
  if (typeof permissions === "string" || permissions === undefined) return false
  return Object.values(permissions).includes("write")
}

// `secrets.X` in an expression. Not `needs.secrets.result`, a job's name.
const readsSecret = /(?<![\w.])secrets\./
const install = /^bun install( --[\w-]+)*$/
const runScript = /^bun run ([\w:.-]+)$/
// One Wrangler command: no second command, no substitution, no redirect.
const wranglerOnly = /^wrangler( [^;&|`$()<>]+)?$/

function scriptsIn(folder: string): Record<string, string> {
  try {
    const manifest = JSON.parse(
      readFileSync(join(folder, "package.json"), "utf8")
    ) as { scripts?: Record<string, string> }
    return manifest.scripts ?? {}
  } catch {
    return {}
  }
}

// What a job beside a deploy secret may run (#394): an install without
// lifecycle scripts, and package scripts that are one Wrangler command each.
// Everything else, a build above all, belongs in a job with no environment
// and no secret, which hands its files over as an artifact.
function deployJobProblems(
  shown: string,
  id: string,
  job: Job,
  root: string
): string[] {
  const holdsSecret =
    job.environment !== undefined || readsSecret.test(JSON.stringify(job))
  if (!holdsSecret) return []
  const found: string[] = []
  const advice =
    "Build in a job with no environment and no secret, and hand the files over as an artifact."
  for (const step of job.steps ?? []) {
    if (step.run === undefined) continue
    const label = `${shown}: job "${id}", step "${step.name ?? step.run.split("\n")[0]}"`
    const folder =
      step["working-directory"] ?? job.defaults?.run?.["working-directory"]
    const lines = step.run
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line !== "" && !line.startsWith("#"))
    for (const line of lines) {
      if (install.test(line)) {
        if (!line.includes(" --ignore-scripts")) {
          found.push(
            `${label} names an environment or reads a secret and installs with lifecycle scripts. Add --ignore-scripts.`
          )
        }
        if (!line.includes(" --frozen-lockfile")) {
          found.push(
            `${label} names an environment or reads a secret and installs without --frozen-lockfile.`
          )
        }
        continue
      }
      const script = line.match(runScript)?.[1]
      const command =
        script === undefined
          ? undefined
          : scriptsIn(join(root, folder ?? "."))[script]
      if (command !== undefined && wranglerOnly.test(command)) continue
      const what =
        script === undefined
          ? `\`${line}\``
          : `\`${line}\`, which is ${command === undefined ? "not a script in its package.json" : `\`${command}\``}`
      found.push(
        `${label} names an environment or reads a secret and runs ${what}. Such a job may only run \`bun install --frozen-lockfile --ignore-scripts\` and \`bun run <script>\` where the script is one Wrangler command. ${advice}`
      )
    }
  }
  return found
}

const problems: string[] = []
const files = readdirSync(directory).filter((file) => /\.ya?ml$/.test(file))

for (const file of files) {
  const path = join(directory, file)
  const shown = process.argv[2] ? path : `.github/workflows/${file}`
  const workflow = Bun.YAML.parse(readFileSync(path, "utf8")) as Workflow
  if (triggers(workflow.on).includes("pull_request_target")) {
    problems.push(
      `${shown}: starts on pull_request_target, which gives a pull request from any fork the base repository's token and secrets. Use pull_request, or workflow_run with read-only work.`
    )
  }
  for (const [id, job] of Object.entries(workflow.jobs ?? {})) {
    problems.push(
      ...deployJobProblems(shown, id, job, join(directory, "..", ".."))
    )
    const permissions = job.permissions ?? workflow.permissions
    if (permissions === undefined) {
      problems.push(
        `${shown}: job "${id}" names no permissions. Set them on the workflow or the job, so the repository's default can't widen them.`
      )
      continue
    }
    if (!canWrite(permissions)) continue
    if (job.uses) {
      problems.push(
        `${shown}: job "${id}" can write and calls another workflow (${job.uses}). Give it read-only permissions, or check that workflow by hand and list it here.`
      )
    }
    for (const step of job.steps ?? []) {
      const label = `${shown}: job "${id}", step "${step.name ?? step.uses ?? step.run?.split("\n")[0]}"`
      const action = forbiddenActions.find((prefix) =>
        step.uses?.startsWith(prefix)
      )
      if (action) {
        problems.push(
          `${label} can write and uses ${action.slice(0, -1)}. Do that in a job with read-only permissions and hand the result over as an artifact.`
        )
      }
      const cloned = step.run?.match(clone)?.[2]
      if (cloned) {
        problems.push(
          `${label} can write and runs ${cloned.replace(/\s+/g, " ")}. Fetch a repository in a job with read-only permissions and hand the result over as an artifact.`
        )
      }
      const interpreter = step.run?.match(scriptFile)?.[2]
      if (interpreter) {
        problems.push(
          `${label} can write and runs a file with ${interpreter}. A job that can write runs only the commands written in its workflow.`
        )
      }
      const command = step.run?.match(packageManager)?.[2]
      if (command) {
        problems.push(
          `${label} can write and runs ${command}. Run package code in a job with read-only permissions and hand the result over as an artifact.`
        )
      }
    }
  }
}

if (problems.length > 0) {
  for (const problem of problems) console.log(`::error::${problem}`)
  process.exit(1)
}
console.log(
  `${files.length} workflows checked: every job names its permissions, none starts on pull_request_target, no job that can write runs package code, a script file or a clone, or checks out the repository, and no job beside a secret runs a build.`
)
