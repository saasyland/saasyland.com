import * as zod from "zod"

import { GITHUB } from "~/src/integrations/github/github.constants"

const WEIGHTS = /^[1-9]\d*(?::[1-9]\d*)*$/u

const permissions = zod.record(zod.string(), zod.string())

const inputs = zod.record(zod.string(), zod.union([zod.string(), zod.number(), zod.boolean()]))

const concurrencyGroup = zod.strictObject({
  "cancel-in-progress": zod.union([zod.string(), zod.boolean()]),
  group: zod.string(),
  queue: zod.literal("max").optional(),
})

const callingJob = zod.looseObject({ permissions: permissions.optional() })

const callingWorkflow = zod.object({ jobs: zod.record(zod.string(), callingJob) })

const checkoutOptions = zod.object({ options: zod.string() })

const checkoutPath = zod.object({ path: zod.string() })

const checkoutStep = zod.looseObject({ run: zod.string().optional(), with: inputs.optional() })

const checkoutSteps = zod.looseObject({ steps: zod.array(checkoutStep).default([]) })

const concurrency = zod.object({ settings: zod.string() })

const createdBug = zod.tuple([zod.array(zod.string()), zod.array(zod.string())])

const credentialsStep = zod.looseObject({
  env: inputs.optional(),
  id: zod.string().optional(),
  name: zod.string(),
  run: zod.string().optional(),
})

const credentialsJob = zod.looseObject({ steps: zod.array(credentialsStep) })

const deployStep = zod.object({
  env: zod.record(zod.string(), zod.string()).optional(),
  if: zod.string().optional(),
  name: zod.string(),
  run: zod.string().optional(),
})

const deploySteps = zod.object({ steps: zod.array(deployStep) })

const deployJob = zod.object({ jobs: zod.object({ deploy: deploySteps }) })

const deployWorkflow = zod.object({ jobs: zod.object({ deploy: credentialsJob }) })

const dispatchOptions = zod.object({ options: zod.string() })

const environmentUrl = zod.object({ fallbackUrl: zod.string(), target: zod.string(), targetUrl: zod.string() })

const humanReviewStep = zod.looseObject({
  env: zod.record(zod.string(), zod.string()).optional(),
  if: zod.string(),
  run: zod.string().optional(),
  uses: zod.string().optional(),
  with: inputs.optional(),
})

const humanReviewJob = zod.looseObject({
  name: zod.string(),
  permissions: zod.record(zod.string(), zod.string()),
  steps: zod.array(humanReviewStep),
})

const humanReviewWorkflow = zod.object({
  jobs: zod.object({ label: humanReviewJob }),
  on: zod.record(zod.string(), zod.json()),
  permissions: zod.record(zod.string(), zod.string()),
})

const issueLinksStep = zod.looseObject({
  env: zod.record(zod.string(), zod.string()).optional(),
  if: zod.string().optional(),
  run: zod.string().optional(),
  uses: zod.string().optional(),
  with: inputs.optional(),
})

const issueLinksJob = zod.looseObject({
  if: zod.string().optional(),
  name: zod.string(),
  permissions: zod.record(zod.string(), zod.string()),
  steps: zod.array(issueLinksStep),
})

const pullRequestTrigger = zod.object({ branches: zod.array(zod.string()), types: zod.array(zod.string()) })

const issueLinksWorkflow = zod.object({
  jobs: zod.object({ links: issueLinksJob }),
  on: zod.object({ merge_group: zod.null(), pull_request: pullRequestTrigger }),
  permissions: zod.record(zod.string(), zod.string()),
})

const jobEntries = zod.object({ entries: zod.string() })

const jobHeader = zod.object({ id: zod.string() })

const manualInput = zod.looseObject({ required: zod.boolean() })

const manualStart = zod.object({ inputs: zod.object({ run: manualInput }) })

const matrix = zod.object({ shard: zod.array(zod.number()) })

const mergeQueueStep = zod.looseObject({ if: zod.string().default(""), run: zod.string().default("") })

const mergeQueueSteps = zod.array(mergeQueueStep).default([])

const mergeQueueJob = zod.looseObject({ steps: mergeQueueSteps })

const mergeQueueWorkflow = zod.object({ jobs: zod.record(zod.string(), mergeQueueJob) })

const reportStep = zod.object({ env: zod.record(zod.string(), zod.coerce.string()), run: zod.string() })

const nightlyFailureJob = zod.object({ steps: zod.tuple([reportStep]) })

const runEnd = zod.object({ types: zod.array(zod.string()), workflows: zod.array(zod.string()) })

const nightlyFailureWorkflow = zod.object({
  concurrency: concurrencyGroup,
  jobs: zod.object({ report: nightlyFailureJob }),
  on: zod.strictObject({ [GITHUB.WORKFLOW_EVENT.MANUAL]: manualStart, workflow_run: runEnd }),
  permissions: zod.record(zod.string(), zod.string()),
})

const permissionLevels = zod.record(zod.string(), zod.enum(["none", "read", "write"]))

const reusableWorkflow = zod.object({ file: zod.string() })

const scenarioMatrix = zod.object({ scenarios: zod.string() })

const scheduledStart = zod.object({ cron: zod.string() })

const scheduledWorkflow = zod.object({
  name: zod.string(),
  on: zod.looseObject({ [GITHUB.WORKFLOW_EVENT.SCHEDULE]: zod.array(scheduledStart) }),
})

const script = zod.object({ script: zod.string() })

const shardMatrix = zod.object({ shards: zod.string() })

const shards = zod.object({ matrix })

const templateStep = zod.looseObject({
  env: zod.record(zod.string(), zod.string()).optional(),
  if: zod.string().optional(),
  run: zod.string().optional(),
  uses: zod.string().optional(),
  with: inputs.optional(),
})

const templateJob = zod.looseObject({
  env: zod.record(zod.string(), zod.string()).optional(),
  if: zod.string().optional(),
  name: zod.string(),
  permissions: zod.record(zod.string(), zod.string()),
  steps: zod.array(templateStep),
})

const templateWorkflow = zod.object({
  concurrency: concurrencyGroup,
  jobs: zod.object({ template: templateJob }),
  on: zod.record(zod.string(), zod.json()),
  permissions: zod.record(zod.string(), zod.string()),
})

const triggerLists = zod.tuple([zod.array(zod.string()), zod.array(zod.string())])

const triggers = zod.object({ triggers: zod.string() })

const weights = zod.object({ PWTEST_SHARD_WEIGHTS: zod.string().regex(WEIGHTS) })

const weightedStep = zod.object({ env: weights })

const workflowJob = zod.looseObject({ permissions: permissionLevels.optional(), uses: zod.string().optional() })

const workflowJobs = zod.object({
  jobs: zod.record(zod.string(), workflowJob),
  permissions: permissionLevels.optional(),
})

export const workflowsZodSchemas = {
  callingWorkflow,
  checkoutOptions,
  checkoutPath,
  checkoutStep,
  checkoutSteps,
  concurrency,
  createdBug,
  credentialsJob,
  deployJob,
  deployWorkflow,
  dispatchOptions,
  environmentUrl,
  humanReviewWorkflow,
  issueLinksWorkflow,
  jobEntries,
  jobHeader,
  mergeQueueJob,
  mergeQueueWorkflow,
  nightlyFailureWorkflow,
  permissionLevels,
  reusableWorkflow,
  scenarioMatrix,
  scheduledWorkflow,
  script,
  shardMatrix,
  shards,
  templateWorkflow,
  triggerLists,
  triggers,
  weightedStep,
  workflowJobs,
}
