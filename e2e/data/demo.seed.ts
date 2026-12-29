import { seedDemoPeople } from "~/e2e/data/auth.demo.seed"
import { seedDemoProgress } from "~/e2e/data/courses.demo.seed"
import { seedDemoSubscribers } from "~/e2e/data/newsletter.demo.seed"
import type { E2e } from "~/e2e/e2e.types"

export const DEMO_LOCAL_SEED: readonly E2e["demoSeed"][] = [seedDemoPeople, seedDemoProgress, seedDemoSubscribers]
