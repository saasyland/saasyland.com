import { readFileSync } from "node:fs"
import process from "node:process"

import { FAILURE_EXIT_CODE, runProgramAsync } from "~/src/platform/executables"
import { type BrowserTest, FLOWS, listBrowserTests, testLabel } from "~/src/platform/flow-inventory"

import { FLOW_STATUS, type Flow, type FlowTest } from "~/e2e/data/flows"

const JOURNEY_SPEC = "e2e/deployed/journey.spec.ts"

interface FlowCheck {
  readonly flows: readonly Flow[]
  readonly journey: string
  readonly tests: readonly BrowserTest[]
}

const testProblems = ({
  id,
  listed,
  references,
}: {
  readonly id: string
  readonly listed: ReadonlyMap<string, BrowserTest>
  readonly references: readonly FlowTest[]
}): string[] =>
  references.flatMap((reference) => {
    const test = listed.get(testLabel(reference))

    if (test) {
      return test.skipped ? [`${id}: "${reference.title}" in ${reference.spec} is skipped`] : []
    }

    return [`${id}: ${reference.spec} has no test "${reference.title}"`]
  })

const reasonProblems = (flow: Flow): string[] => {
  if (flow.status === FLOW_STATUS.COVERED || flow.reason.trim().length > 0) {
    return []
  }

  return [`${flow.id}: a ${flow.status} flow says why in its reason`]
}

const journeyProblems = ({ flow: { id, journeySteps = [] }, journey }: { readonly flow: Flow; readonly journey: string }): string[] =>
  journeySteps
    .filter((step) => !journey.includes(`test.step(${JSON.stringify(step)}`))
    .map((step) => `${id}: ${JOURNEY_SPEC} has no step "${step}"`)

export const flowProblems = ({ flows, journey, tests }: FlowCheck): string[] => {
  const listed = new Map(tests.map((test) => [testLabel(test), test]))
  const ids = flows.map(({ id }) => id)
  const repeated = new Set(ids.filter((id, index) => ids.indexOf(id) !== index))

  return [
    ...[...repeated].map((id) => `${id}: more than one flow has this id`),
    ...flows.flatMap((flow) => [
      ...testProblems({ id: flow.id, listed, references: flow.tests ?? [] }),
      ...reasonProblems(flow),
      ...journeyProblems({ flow, journey }),
    ]),
  ]
}

export const readJourney = (): string => readFileSync(JOURNEY_SPEC, "utf8")

export const checkFlows = async (listTests: () => Promise<readonly BrowserTest[]> = listBrowserTests): Promise<void> => {
  const problems = flowProblems({ flows: FLOWS, journey: readJourney(), tests: await listTests() })

  if (problems.length > 0) {
    console.error(problems.join("\n"))
    process.exitCode = FAILURE_EXIT_CODE
  }
}

await runProgramAsync({ main: checkFlows, meta: import.meta })
