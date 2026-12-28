import { readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { importClosure, importSpecifiers } from "~/src/lib/testing/lib/import-closure"

const WORKER_ENTRY = "src/server.ts"
const DOCUMENT_REWRITES = "src/integrations/cloudflare-workers/workers.document-rewrites.ts"
const START_SERVER = "@tanstack/react-start/server"

const WORKER_FOLDER = "src/integrations/cloudflare-workers/"
const ON_DEMAND_IMPORT = /\bimport\(/u

describe("the start of the Worker", () => {
  it("starts the Worker without the database and the email client, which only some requests need", () => {
    const closure = importClosure([WORKER_ENTRY])

    expect(closure).not.toContain("src/integrations/cloudflare-d1/d1.database.ts")
    expect(closure).not.toContain("src/integrations/drizzle-orm/drizzle.errors.ts")
    expect(closure.filter((file) => file.startsWith("src/integrations/resend/"))).toStrictEqual([])
  })

  it("imports everything the Worker's own code needs at the top of its files", () => {
    const files = [WORKER_ENTRY, ...importClosure([WORKER_ENTRY]).filter((file) => file.startsWith(WORKER_FOLDER))]

    expect(files).toContain(DOCUMENT_REWRITES)
    expect(files.filter((file) => ON_DEMAND_IMPORT.test(readFileSync(file, "utf8")))).toStrictEqual([])
  })

  it("writes into a page without the server code of TanStack Start, which splits the Worker into more files than it may have", () => {
    const closure = importClosure([DOCUMENT_REWRITES])

    expect(closure).toContain("src/modules/license/license.rewrite.ts")
    expect(closure.filter((file) => importSpecifiers(file).includes(START_SERVER))).toStrictEqual([])
  })
})
