import { seedDemoAccounts, seedDemoPeople } from "~/e2e/data/auth.demo.seed"
import { seedDemoProgress } from "~/e2e/data/courses.demo.seed"
import type { DemoSeed } from "~/e2e/data/demo"
import { seedDemoLicenses } from "~/e2e/data/license.demo.seed"
import { seedDemoSubscribers } from "~/e2e/data/newsletter.demo.seed"

export const DEMO_LOCAL_SEED: readonly DemoSeed[] = [seedDemoPeople, seedDemoProgress, seedDemoSubscribers]

export const DEMO_README_SEED: readonly DemoSeed[] = [...DEMO_LOCAL_SEED, seedDemoAccounts, seedDemoLicenses]
