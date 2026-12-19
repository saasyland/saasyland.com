import { mapInSequence } from "~/src/lib/sequence"

import { DEMO_README_SEED } from "~/e2e/data/demo.seed"
import { TEST_WORKER_KIND, type TestWorkerEntry } from "~/e2e/data/worker"

export const DEMO_TEST_PATH = "/__test/demo"

export const DEMO_TEST_WORKER = [
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: DEMO_TEST_PATH,

    respond: async () => {
      const now = Date.now()

      return Response.json({ seeded: await mapInSequence({ items: DEMO_README_SEED, run: (seed) => seed(now) }) })
    },
  },
] as const satisfies readonly TestWorkerEntry[]
