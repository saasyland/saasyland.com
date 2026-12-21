import { describe, expect, it } from "vite-plus/test"

import { LINT_CRITERION, LINT_EXCEPTIONS, LINT_EXCEPTION_CRITERIA, LINT_PRINTED_CRITERIA } from "~/src/platform/lint/exceptions"
import { LINT_SCOPE } from "~/src/platform/lint/scopes"

import { codeUnitOrder } from "~/src/lib/sort-order"

import messages from "~/messages/en-US/lint-exceptions.json"

describe("the lint exceptions", () => {
  it("gives every entry a reason the docs can print, and keeps no reason that no entry uses", () => {
    const reasons = new Set(LINT_EXCEPTIONS.map(({ reason }) => reason))

    expect([...reasons].toSorted(codeUnitOrder)).toStrictEqual(Object.keys(messages.reasons).toSorted(codeUnitOrder))
  })

  it("names every criterion and every scope in the messages", () => {
    expect(Object.keys(messages.criteria).toSorted(codeUnitOrder)).toStrictEqual(Object.values(LINT_CRITERION).toSorted(codeUnitOrder))
    expect(Object.keys(messages.scopes).toSorted(codeUnitOrder)).toStrictEqual(Object.values(LINT_SCOPE).toSorted(codeUnitOrder))
  })

  it("never prints or counts a rule the code does not follow yet", () => {
    expect(LINT_PRINTED_CRITERIA).not.toContain(LINT_CRITERION.PENDING)
    expect(LINT_EXCEPTION_CRITERIA).not.toContain(LINT_CRITERION.PENDING)
  })
})
