import { expect, it } from "vite-plus/test"

import { importClosure, importSpecifiers, onDemandImports } from "~/src/platform/testing/lib/import-closure"

const WORKER_ENTRY = "src/server.ts"
const DOCUMENT_REWRITES = "src/platform/worker/document-rewrites.ts"
const START_SERVER = "@tanstack/react-start/server"

it("loads polar.boot.ts on a cold start of the Worker, and none of the larger files whose values it does not need, which the boot budget cannot hold", () => {
  const closure = importClosure([WORKER_ENTRY])

  expect(closure).toContain("src/integrations/polar/polar.boot.ts")
  expect(closure).not.toContain("src/integrations/drizzle-orm/drizzle.errors.ts")
  expect(closure).not.toContain("src/integrations/polar/polar.constants.ts")
  expect(closure).not.toContain("src/integrations/polar/polar.utils.ts")
  expect(closure).not.toContain("src/modules/license/license.constants.ts")
})

it("writes into a page without the server code of TanStack Start, which splits the Worker into more files than it may have", () => {
  const rewrites = onDemandImports(DOCUMENT_REWRITES)

  expect(rewrites).not.toStrictEqual([])
  expect(importClosure(rewrites).filter((file) => importSpecifiers(file).includes(START_SERVER))).toStrictEqual([])
})
