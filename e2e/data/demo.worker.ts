import { seedDemoAccounts } from "~/e2e/data/auth.demo.seed"
import { DEMO_TEST_PATH } from "~/e2e/data/demo"
import { DEMO_LOCAL_SEED } from "~/e2e/data/demo.seed"
import { seedDemoLicenses } from "~/e2e/data/license.demo.seed"
import { TEST_WORKER_KIND } from "~/e2e/data/worker"
import type { E2e } from "~/e2e/e2e.types"

const DEMO_README_SEED: readonly E2e["demoSeed"][] = [...DEMO_LOCAL_SEED, seedDemoAccounts, seedDemoLicenses]

export const DEMO_TEST_WORKER = [
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: DEMO_TEST_PATH,

    respond: async () => {
      const now = Date.now()

      return Response.json({ seeded: await Array.fromAsync(DEMO_README_SEED, (seed) => seed(now)) })
    },
  },
] as const satisfies readonly E2e["workerEntry"][]
