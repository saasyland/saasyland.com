import { readFileSync } from "node:fs"

import { listBrowserTests, testLabel } from "~/src/lib/checks/flow-inventory"
import { runProgramAsync } from "~/src/lib/programs/executables"
import { reportProblems } from "~/src/lib/programs/report-problems"

import { FLOWS } from "~/e2e/data/flow-list"
import { FLOW_STATUS } from "~/e2e/data/flows"
import type { E2e } from "~/e2e/e2e.types"

const JOURNEY_SPEC = "e2e/deployed/journey.spec.ts"

const testProblems = ({
  id,
  listed,
  references,
}: {
  readonly id: string
  readonly listed: ReadonlyMap<string, E2e["browserTest"]>
  readonly references: readonly E2e["flowTest"][]
}): string[] =>
  references.flatMap((reference) => {
    const test = listed.get(testLabel(reference))

    if (test) {
      return test.skipped ? [`${id}: "${reference.title}" in ${reference.spec} is skipped`] : []
    }

    return [`${id}: ${reference.spec} has no test "${reference.title}"`]
  })

const reasonProblems = (flow: E2e["flow"]): string[] => {
  if (flow.status === FLOW_STATUS.COVERED || Boolean(flow.reason.trim())) {
    return []
  }

  return [`${flow.id}: a ${flow.status} flow says why in its reason`]
}

const journeyProblems = ({
  flow: { id, journeySteps = [] },
  journey,
}: {
  readonly flow: E2e["flow"]
  readonly journey: string
}): string[] =>
  journeySteps
    .filter((step) => !journey.includes(`test.step(${JSON.stringify(step)}`))
    .map((step) => `${id}: ${JOURNEY_SPEC} has no step "${step}"`)

export const flowProblems = ({
  flows,
  journey,
  tests,
}: {
  readonly flows: readonly E2e["flow"][]
  readonly journey: string
  readonly tests: readonly E2e["browserTest"][]
}): string[] => {
  const listed = new Map(tests.map((test) => [testLabel(test), test]))
  const repeated = [...Map.groupBy(flows, ({ id }) => id)].filter(([, sharing]) => sharing.length > 1)

  return [
    ...repeated.map(([id]) => `${id}: more than one flow has this id`),
    ...flows.flatMap((flow) => [
      ...testProblems({ id: flow.id, listed, references: flow.tests ?? [] }),
      ...reasonProblems(flow),
      ...journeyProblems({ flow, journey }),
    ]),
  ]
}

export const readJourney = (): string => readFileSync(JOURNEY_SPEC, "utf8")

const PASSED = "✅ Every flow names a browser test that exists, or the reason it has none."

export const checkFlows = async (listTests: () => Promise<readonly E2e["browserTest"][]> = listBrowserTests): Promise<void> => {
  reportProblems({ passed: PASSED, problems: flowProblems({ flows: FLOWS, journey: readJourney(), tests: await listTests() }) })
}

await runProgramAsync({ main: checkFlows, meta: import.meta })
