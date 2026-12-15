import { expect, it } from "vite-plus/test"

import { importClosure } from "~/src/platform/testing/lib/import-closure"

const WORKER_ENTRY = "src/server.ts"

it("keeps polar.constants.ts out of what the Worker evaluates on a cold start", () => {
  const closure = importClosure([WORKER_ENTRY])

  expect(closure).toContain("src/integrations/polar/polar.hosts.ts")
  expect(closure).not.toContain("src/integrations/polar/polar.constants.ts")
})
