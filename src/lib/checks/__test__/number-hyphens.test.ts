import { parse } from "@formatjs/icu-messageformat-parser"
import { describe, expect, it } from "vite-plus/test"

import { numberHyphenProblems } from "~/src/lib/checks/number-hyphens"

const problemsOf = (message: string): string[] => numberHyphenProblems(parse(message))

const joined = (compound: string): string =>
  `joins “${compound}” with an ordinary hyphen, where a line can break after the number; reword it so the number stands before its word`

describe("numberHyphenProblems", () => {
  it.each([
    { compound: "6-digit", message: "Enter the 6-digit code." },
    { compound: "{callMinutes, number}-minute", message: "One {callMinutes, number}-minute call" },
    { compound: "#-day", message: "{days, plural, one {a #-day trial} other {a #-day trial}}" },
    { compound: "9-language", message: "<strong>A 9-language catalogue</strong>" },
    { compound: "60-minute", message: "{kind, select, call {A 60-minute call} other {A call}}" },
  ])("fails $compound", ({ compound, message }) => {
    expect(new Set(problemsOf(message))).toStrictEqual(new Set([joined(compound)]))
  })

  it.each([
    "SHA-256-Hash and a D1-Bindung",
    "Version 0.1.0-beta.3 and COVID-19-safe",
    "Deine {tier}-Lizenz",
    "Within {days, number} days",
    "Code between {count, number}<strong>-marks</strong>",
    "Ends at {count, number}",
    "{count, plural, one {# day} other {# days}}",
  ])("passes %s", (message) => {
    expect(problemsOf(message)).toStrictEqual([])
  })
})
