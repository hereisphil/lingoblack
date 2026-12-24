// The deploy-job rule of check-workflows.ts (#394), run on small made-up
// repositories. Run with `bun run test:workflows` at the repository root.
import { expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

const script = join(import.meta.dir, "check-workflows.ts")

const packages = {
  "package.json": {
    scripts: {
      build: "turbo build",
      "deploy:prod": "turbo build && bun run --cwd apps/gate deploy:production",
    },
  },
  "apps/gate/package.json": {
    scripts: {
      "deploy:production": 'wrangler deploy --env=""',
      "deploy:chained": "wrangler deploy && vite build",
    },
  },
}

// Checks one workflow whose only job is `job`, in a repository of its own.
function check(job: string, directory?: string) {
  const root = mkdtempSync(join(tmpdir(), "check-workflows-"))
  try {
    for (const [path, manifest] of Object.entries(packages)) {
      mkdirSync(join(root, path, ".."), { recursive: true })
      writeFileSync(join(root, path), JSON.stringify(manifest))
    }
    const workflows = join(root, ".github", "workflows")
    mkdirSync(workflows, { recursive: true })
    writeFileSync(
      join(workflows, "deploy.yml"),
      `permissions:\n  contents: read\njobs:\n  deploy:\n${job}`
    )
    const result = Bun.spawnSync(["bun", script, directory ?? workflows])
    return { code: result.exitCode, output: result.stdout.toString() }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

const token = `        env:
          CLOUDFLARE_API_TOKEN: \${{ secrets.CLOUDFLARE_API_TOKEN }}
`

function deployJob(
  steps: string,
  environment = "    environment: production\n"
) {
  return `    runs-on: ubuntu-latest\n${environment}    steps:\n${steps}`
}

const install = `      - name: Install
        run: bun install --frozen-lockfile --ignore-scripts
`
const gateDeploy = `      - name: Deploy
        working-directory: apps/gate
        run: bun run deploy:production
${token}`

test("a job that names an environment may install without scripts and run Wrangler", () => {
  const { code, output } = check(deployJob(install + gateDeploy))
  expect(output).toContain("1 workflows checked")
  expect(code).toBe(0)
})

test("a job that names an environment and runs a build fails", () => {
  const { code, output } = check(
    deployJob(`${install}      - name: Build\n        run: bun run build\n`)
  )
  expect(code).toBe(1)
  expect(output).toContain('step "Build"')
  expect(output).toContain("`turbo build`")
})

test("a script that builds and then deploys fails", () => {
  const { code, output } = check(
    deployJob(
      `${install}      - name: Ship\n        run: bun run deploy:prod\n${token}`
    )
  )
  expect(code).toBe(1)
  expect(output).toContain('step "Ship"')
})

test("a script that runs a second command after Wrangler fails", () => {
  const { code } = check(
    deployJob(
      `${install}      - name: Ship\n        working-directory: apps/gate\n        run: bun run deploy:chained\n`
    )
  )
  expect(code).toBe(1)
})

test("a build tool run directly fails, on any line of the step", () => {
  const { code, output } = check(
    deployJob(
      `${install}      - name: Ship\n        working-directory: apps/gate\n        run: |\n          bun run deploy:production\n          bun run vite build\n`
    )
  )
  expect(code).toBe(1)
  expect(output).toContain("`bun run vite build`")
})

test("an install with lifecycle scripts fails", () => {
  const { code, output } = check(
    deployJob(
      `      - name: Install\n        run: bun install --frozen-lockfile\n${gateDeploy}`
    )
  )
  expect(code).toBe(1)
  expect(output).toContain("--ignore-scripts")
})

test("a job that reads a secret with no environment follows the same rule", () => {
  const { code, output } = check(
    deployJob(`      - name: Build\n        run: bun run build\n${token}`, "")
  )
  expect(code).toBe(1)
  expect(output).toContain('step "Build"')
})

test("a job with no environment and no secret may build", () => {
  const { code } = check(
    deployJob(
      `      - name: Install\n        run: bun install --frozen-lockfile\n      - name: Build\n        run: bun run build\n`,
      ""
    )
  )
  expect(code).toBe(0)
})

test("this repository's own workflows pass", () => {
  const result = Bun.spawnSync(["bun", script])
  expect(result.stdout.toString()).toContain("workflows checked")
  expect(result.exitCode).toBe(0)
})
