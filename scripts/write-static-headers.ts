// Writes apps/web/public/_headers from apps/gate/src/security-headers.ts (#302).
// Cloudflare reads that file to put the security headers on the files it
// serves without running the gate Worker. Run with `bun run headers:write` at
// the repository root after changing a header;
// apps/gate/src/security-headers.test.ts fails until the file matches.
import { writeFileSync } from "node:fs"
import { join } from "node:path"

import { staticHeadersFile } from "../apps/gate/src/security-headers"

const target = join(import.meta.dir, "..", "apps", "web", "public", "_headers")
writeFileSync(target, staticHeadersFile())
console.log(`Wrote ${target}`)
