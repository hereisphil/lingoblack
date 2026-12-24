// Runs the weekly dependency job's publish step against a stand-in for `gh`,
// and checks which pull request it refreshes or opens (#400). The step is read
// from dependency-update.yml itself, so the test runs the real script.
// Needs bash, jq and base64. No network, no token, no dependencies.
// Run with `bun run check:workflows` at the repository root; CI runs it in verify.yml.
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

type Step = { name?: string; run?: string }
type Workflow = {
  env?: Record<string, string>
  jobs?: Record<string, { steps?: Step[] }>
}

type Pull = {
  number: number
  state: "open" | "closed"
  base: { ref: string }
  head: { ref: string; label: string; repo: { full_name: string } | null }
}

type Scenario = {
  name: string
  pulls: Pull[]
  /** The stand-in answers every pull request, whatever the lookup asked for. */
  ignoresFilters?: boolean
  /** The pull request the step must refresh, or "new" when it must open one. */
  expected: number | "new"
}

const REPO = "lingo/app"
const OWNER = "lingo"
const SHA = "a".repeat(40)

const file = join(
  import.meta.dir,
  "..",
  ".github",
  "workflows",
  "dependency-update.yml"
)
const workflow = Bun.YAML.parse(readFileSync(file, "utf8")) as Workflow
const BRANCH = workflow.env?.BRANCH
const script = workflow.jobs?.publish?.steps?.find(
  (step) => step.name === "Open or Refresh the Pull Request"
)?.run
if (!BRANCH || !script) {
  console.log(
    "::error::dependency-update.yml has no BRANCH or no publish step named 'Open or Refresh the Pull Request'. Update scripts/check-dependency-publish.ts with the new name."
  )
  process.exit(1)
}

// The stand-in for `gh`. It knows only the calls the step makes, and fails on
// any other, so a new call has to be added here on purpose.
const stub = String.raw`#!/usr/bin/env bash
set -euo pipefail
printf '%s\n' "$*" >> "$STUB/calls.log"
[ "$1" = api ] || { echo "stand-in gh: unknown command: $*" >&2; exit 1; }
shift
method="" sends="" endpoint="" filter="" body="" title="" head="" base="" state=""
while [ $# -gt 0 ]; do
  case "$1" in
    -X | --method) method=$2; shift 2 ;;
    --jq) filter=$2; shift 2 ;;
    --input) sends=1; shift 2 ;;
    -f | -F)
      sends=1
      key=${"${2%%=*}"} value=${"${2#*=}"}
      case "$key" in
        body) body=${"${value#@}"} ;;
        title) title=$value ;;
        head) head=$value ;;
        base) base=$value ;;
        state) state=$value ;;
      esac
      shift 2 ;;
    -*) echo "stand-in gh: unknown flag: $1" >&2; exit 1 ;;
    *) endpoint=$1; shift ;;
  esac
done
# Like gh, a call that sends fields is a POST unless it names a method.
[ -n "$method" ] || { [ -n "$sends" ] && method=POST || method=GET; }
answer() { if [ -n "$filter" ]; then jq -r "$filter"; else cat; fi; }
pulls="repos/$GITHUB_REPOSITORY/pulls"
case "$method $endpoint" in
  "GET repos/$GITHUB_REPOSITORY/compare/"*) echo '{"status":"identical"}' | answer ;;
  "POST graphql")
    echo '{"data":{"createCommitOnBranch":{"commit":{"oid":"${"b".repeat(40)}","signature":{"isValid":true}}}}}' | answer ;;
  "GET repos/$GITHUB_REPOSITORY/git/ref/"* | *" repos/$GITHUB_REPOSITORY/git/refs"*) echo '{}' ;;
  "GET $pulls")
    if [ -n "${"${STUB_IGNORES_FILTERS:-}"}" ]; then
      cat "$STUB/pulls.json"
    else
      # A branch named without its owner matches that branch in any repository.
      jq --arg head "$head" --arg base "$base" --arg state "$state" '
        [.[] | select(
          (if ($head | contains(":")) then .head.label == $head else .head.ref == $head end)
          and .base.ref == $base and .state == $state
        )]' "$STUB/pulls.json"
    fi | answer ;;
  "PATCH $pulls/"*) cp "$body" "$STUB/refreshed-${"${endpoint##*/}"}.md"; echo '{}' ;;
  "POST $pulls")
    jq -n --arg title "$title" --arg head "$head" --arg base "$base" --rawfile body "$body" \
      '{title: $title, head: $head, base: $base, body: $body}' > "$STUB/opened.json"
    echo '{"number":99,"html_url":"https://example.invalid/pull/99"}' | answer ;;
  *) echo "stand-in gh: unknown call: $method $endpoint" >&2; exit 1 ;;
esac
`

// The runner has GNU base64. Where the local one doesn't take `-w0 file`
// (macOS), a small stand-in gives the same answer.
const gnuBase64 =
  Bun.spawnSync(["base64", "-w0", file], { stdout: "ignore", stderr: "ignore" })
    .exitCode === 0
const base64Stub = String.raw`#!/bin/sh
[ "$1" = -w0 ] && shift
exec /usr/bin/base64 -i "$1"
`

function pull(
  number: number,
  repo: string,
  ref: string,
  rest: Partial<Pull> = {}
): Pull {
  return {
    number,
    state: "open",
    base: { ref: "dev" },
    head: {
      ref,
      label: `${repo.split("/")[0]}:${ref}`,
      repo: { full_name: repo },
    },
    ...rest,
  }
}

const unrelated = pull(11, REPO, "123-feat-something_else")
const fromElsewhere = pull(12, "stranger/app", BRANCH)
const own = pull(7, REPO, BRANCH)

const scenarios: Scenario[] = [
  { name: "no pull request is open", pulls: [], expected: "new" },
  {
    name: "only unrelated pull requests are open",
    pulls: [unrelated, fromElsewhere],
    expected: "new",
  },
  {
    name: "its own pull request is listed after unrelated ones",
    pulls: [fromElsewhere, unrelated, own],
    expected: 7,
  },
  {
    name: "the list comes back unfiltered, without its own pull request",
    pulls: [fromElsewhere, unrelated],
    ignoresFilters: true,
    expected: "new",
  },
  {
    name: "the list comes back unfiltered, with its own pull request",
    pulls: [fromElsewhere, unrelated, own],
    ignoresFilters: true,
    expected: 7,
  },
  {
    name: "its own branch has a pull request into another base, or a closed one",
    pulls: [
      pull(8, REPO, BRANCH, { base: { ref: "stage" } }),
      pull(9, REPO, BRANCH, { state: "closed" }),
    ],
    ignoresFilters: true,
    expected: "new",
  },
  {
    name: "a listed pull request has lost its repository",
    pulls: [
      {
        ...fromElsewhere,
        head: { ...fromElsewhere.head, repo: null },
      },
    ],
    ignoresFilters: true,
    expected: "new",
  },
]

const problems: string[] = []

for (const scenario of scenarios) {
  const root = mkdtempSync(join(tmpdir(), "dependency-publish-"))
  try {
    const bin = join(root, "bin")
    const state = join(root, "state")
    const temp = join(root, "runner")
    mkdirSync(bin)
    mkdirSync(state)
    mkdirSync(join(temp, "update", "files"), { recursive: true })
    writeFileSync(join(bin, "gh"), stub)
    chmodSync(join(bin, "gh"), 0o755)
    if (!gnuBase64) {
      writeFileSync(join(bin, "base64"), base64Stub)
      chmodSync(join(bin, "base64"), 0o755)
    }
    writeFileSync(join(state, "pulls.json"), JSON.stringify(scenario.pulls))
    writeFileSync(join(temp, "update", "files", "bun.lock"), "lockfile\n")
    writeFileSync(join(temp, "update", "bumps.md"), "- example 1.0.0 → 1.0.1\n")

    const run = Bun.spawnSync(["bash", "-c", script], {
      env: {
        PATH: `${bin}:${process.env.PATH}`,
        STUB: state,
        ...(scenario.ignoresFilters ? { STUB_IGNORES_FILTERS: "1" } : {}),
        RUNNER_TEMP: temp,
        GITHUB_REPOSITORY: REPO,
        BRANCH,
        DEV_SHA: SHA,
      },
      stdout: "pipe",
      stderr: "pipe",
    })
    const fail = (message: string) =>
      problems.push(`When ${scenario.name}: ${message}`)

    if (run.exitCode !== 0) {
      fail(
        `the step stopped with ${run.exitCode}.\n${run.stdout.toString()}${run.stderr.toString()}`
      )
      continue
    }

    const calls = readFileSync(join(state, "calls.log"), "utf8")
    const lookup = calls
      .split("\n")
      .find((call) => call.includes(`repos/${REPO}/pulls `))
    for (const field of [`head=${OWNER}:${BRANCH}`, "base=dev", "state=open"]) {
      if (!lookup?.includes(field)) {
        fail(`the lookup didn't ask for ${field}. It was: ${lookup}`)
      }
    }

    const refreshed = scenario.pulls
      .map((listed) => listed.number)
      .filter((number) => existsSync(join(state, `refreshed-${number}.md`)))
    const openedFile = join(state, "opened.json")
    const opened = existsSync(openedFile)
      ? (JSON.parse(readFileSync(openedFile, "utf8")) as {
          title: string
          head: string
          base: string
          body: string
        })
      : undefined

    if (scenario.expected === "new") {
      if (refreshed.length > 0) {
        fail(
          `it refreshed #${refreshed.join(", #")} and should have opened one.`
        )
      }
      if (!opened) {
        fail("it opened no pull request.")
      } else if (
        opened.head !== `${OWNER}:${BRANCH}` ||
        opened.base !== "dev" ||
        opened.title !== "[DX] Weekly dependency update" ||
        !opened.body.includes("example 1.0.0")
      ) {
        fail(`it opened the wrong pull request: ${JSON.stringify(opened)}`)
      }
    } else {
      if (opened)
        fail("it opened a pull request and should have refreshed one.")
      if (refreshed.length !== 1 || refreshed[0] !== scenario.expected) {
        fail(
          `it refreshed ${refreshed.length > 0 ? `#${refreshed.join(", #")}` : "none"} and should have refreshed #${scenario.expected}.`
        )
      } else if (
        !readFileSync(
          join(state, `refreshed-${scenario.expected}.md`),
          "utf8"
        ).includes("example 1.0.0")
      ) {
        fail("the refreshed text has no bump list.")
      }
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

if (problems.length > 0) {
  for (const problem of problems) console.log(`::error::${problem}`)
  process.exit(1)
}
console.log(
  `The publish step of dependency-update.yml passed ${scenarios.length} cases: it refreshes only this repository's own pull request, and opens one when none matches.`
)
