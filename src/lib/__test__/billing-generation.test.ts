import { CHOICE, NONE, STACK_CHOICES, type Stack } from "@saasyland/stack"
import { describe, expect, it } from "vite-plus/test"

import { CLI_GENERATION, CLI_TEMPLATE_SUPPORT } from "~/src/data/cli"
import { BILLING_GENERATION } from "~/src/data/marketing"
import { FEATURE_STATUS } from "~/src/data/navigation.constants"

import { billingGeneration } from "~/src/lib/billing-generation"

const GENERATIONS = [FEATURE_STATUS.AVAILABLE, FEATURE_STATUS.ARRIVING]

const supportWith = (billing: Stack["support"]["choices"]["billing"]): Stack["support"] => ({
  ...CLI_TEMPLATE_SUPPORT,
  choices: { ...CLI_TEMPLATE_SUPPORT.choices, billing },
})

const EVERY_BILLING_OPTION = STACK_CHOICES.filter((choice) => choice.id === CHOICE.BILLING).flatMap((choice) =>
  choice.options.map((option) => option.id),
)

describe("billingGeneration", () => {
  it.each(GENERATIONS)("takes the generation status %s while the templates generate a billing provider", (generation) => {
    expect(billingGeneration({ generation, support: supportWith(EVERY_BILLING_OPTION) })).toBe(generation)
  })

  it.each(GENERATIONS)("stays arriving at generation status %s while the templates generate no billing provider", (generation) => {
    expect(billingGeneration({ generation, support: supportWith([NONE]) })).toBe(FEATURE_STATUS.ARRIVING)
  })

  it("gives the site the billing status of the CLI's generation status and the templates' billing", () => {
    expect(BILLING_GENERATION).toBe(billingGeneration({ generation: CLI_GENERATION, support: CLI_TEMPLATE_SUPPORT }))
  })
})
