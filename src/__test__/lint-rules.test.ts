import { spawnSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, join } from "node:path"
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { repositoryZodSchemas } from "~/src/modules/_core/zod/repository"

import { packageExecutable } from "~/src/lib/programs/executables"

import samples from "~/src/__test__/lint-rules.samples.json"

const LINT_TIMEOUT = 60_000

const codes = samples.flatMap(({ accepts, refuses }) => [...accepts, ...refuses])

const directory = mkdtempSync(join(tmpdir(), "lint-rules-"))

const problems = new Map<string, string[]>()

beforeAll(() => {
  for (const [index, code] of codes.entries()) {
    writeFileSync(join(directory, `${index}.tsx`), `${code}\n`)
  }

  const { stdout } = spawnSync(packageExecutable({ name: PROGRAMS.PACKAGE.VP }), ["lint", "--format", "json", directory], {
    encoding: "utf8",
  })

  for (const { code: rule, filename, help, message } of repositoryZodSchemas.lintReport.parse(JSON.parse(stdout)).diagnostics) {
    const code = codes[Number(basename(filename, ".tsx"))] ?? ""

    problems.set(code, [...(problems.get(code) ?? []), `${rule}: ${message} ${help}`])
  }
}, LINT_TIMEOUT)

afterAll(() => {
  rmSync(directory, { force: true, recursive: true })
})

const isRefused = ({ code, message, rule }: { readonly code: string; readonly message: string; readonly rule: string }): boolean =>
  problems.get(code)?.some((problem) => problem.startsWith(rule) && problem.includes(message)) ?? false

describe("the lint configuration", () => {
  it.each(samples)("refuses $fault and accepts the way to write it", ({ accepts, message, refuses, rule }) => {
    expect([...accepts, ...refuses].filter((code) => isRefused({ code, message, rule }))).toStrictEqual(refuses)
  })
})
