import { expect, it } from "vite-plus/test"

import { importClosure } from "~/src/platform/testing/lib/import-closure"

const WORKER_ENTRY = "src/server.ts"

it("loads polar.boot.ts on a cold start of the Worker, and neither polar.constants.ts nor polar.utils.ts, which the boot budget cannot hold", () => {
  const closure = importClosure([WORKER_ENTRY])

  expect(closure).toContain("src/integrations/polar/polar.boot.ts")
  expect(closure).not.toContain("src/integrations/polar/polar.constants.ts")
  expect(closure).not.toContain("src/integrations/polar/polar.utils.ts")
})
