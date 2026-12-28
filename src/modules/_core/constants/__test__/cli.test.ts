import { NONE, STACK_CHOICES, STACK_EXTRAS, STACK_MODULES } from "@saasyland/stack"
import stack from "@saasyland/stack/package.json" with { type: "json" }
import { posix } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { CLI } from "~/src/modules/_core/constants/cli"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

import stackMessages from "~/messages/en-US/stack.json"
import root from "~/package.json"
import motion from "~/remotion/package.json"
import motionTypes from "~/remotion/tsconfig.json"

const PRERELEASE = /^\d+\.\d+\.\d+-(?<channel>[a-z]+)\.\d+$/u
const CARET_RANGE = /^\^/u
const VIDEO_SHARED_PACKAGES = ["cn", "lucide-react", "react", "react-dom", "use-intl"] as const

const ruled = (
  options: readonly {
    readonly id: string
    readonly unavailableWhen?: Readonly<Record<string, readonly string[]>>
    readonly visibleWhen?: Readonly<Record<string, readonly string[]>>
  }[],
): string[] => options.flatMap((option) => [...Object.keys(option.unavailableWhen ?? {}), ...Object.keys(option.visibleWhen ?? {})])

const sorted = (ids: readonly string[]): string[] => ids.toSorted(codeUnitOrder)

const installed = (entry: string): string => `./${posix.join("node_modules", stack.name, entry)}`

describe("the choices of the CLI", () => {
  it("labels every question, option and extra of the stack in the configurator's messages", () => {
    for (const choice of STACK_CHOICES) {
      expect(sorted(Object.keys(stackMessages[choice.id].options))).toStrictEqual(sorted(choice.options.map((option) => option.id)))
    }

    expect(sorted(Object.keys(stackMessages.extras.options))).toStrictEqual(sorted(STACK_EXTRAS.map((extra) => extra.id)))
  })

  it("counts a CLI module as optional only when its question can be answered with none", () => {
    const optionalChoices = STACK_MODULES.filter((module) => "choiceId" in module).map(({ choiceId }) => choiceId)
    for (const choiceId of optionalChoices) {
      expect(STACK_CHOICES.find((choice) => choice.id === choiceId)?.options.map((option) => option.id)).toContain(NONE)
    }

    expect(REPOSITORY_FACTS).toMatchObject({
      cliExtras: STACK_EXTRAS.length,
      cliModules: STACK_MODULES.length,
      cliOptionalModules: optionalChoices.length,
    })
  })

  it("counts a CLI module as generated when it is always written or the templates write one of its question's options other than none", () => {
    const notGenerated = STACK_MODULES.filter((module) => "choiceId" in module).filter(({ choiceId }) =>
      CLI.TEMPLATE_SUPPORT.choices[choiceId].every((option) => option === NONE),
    )

    expect(notGenerated.map((module) => module.id)).toStrictEqual([])
    expect(REPOSITORY_FACTS.cliGeneratedModules).toBe(STACK_MODULES.length - notGenerated.length)
  })

  it("rules an option out only by answers to earlier questions, and explains every rule beside its question", () => {
    const asked: string[] = []
    for (const choice of STACK_CHOICES) {
      for (const choiceId of ruled(choice.options)) {
        expect(asked).toContain(choiceId)
      }

      expect("note" in stackMessages[choice.id]).toBe(ruled(choice.options).length > 0)

      asked.push(choice.id)
    }

    for (const choiceId of ruled(STACK_EXTRAS)) {
      expect(asked).toContain(choiceId)
    }

    expect(stackMessages.extras.note).not.toBe("")
  })
})

const releaseChannelOf = (version: string): string => PRERELEASE.exec(version)?.groups?.["channel"] ?? CLI.NPM_DIST_TAG.LATEST

describe("the commands of the CLI", () => {
  it("runs the CLI from the npm tag that the installed @saasyland/stack release was published on", () => {
    expect(CLI.RELEASE.CHANNEL).toBe(releaseChannelOf(stack.version))
    expect(CLI.RELEASE.SPEC).toBe(`${CLI.PACKAGE}@${CLI.RELEASE.CHANNEL}`)
  })

  it("passes the generation status and the npm init command to the copy that depends on them", () => {
    expect(CLI.LINE.INIT.command).toBe(`${CLI.PACKAGE_MANAGER.NPM.exec} ${CLI.RELEASE.SPEC} ${CLI.COMMAND.INIT} ${CLI.SCAFFOLD.DIR}`)
    expect(CLI.GENERATION_VALUES).toStrictEqual({ generation: CLI.GENERATION_VALUES.generation, initCommand: CLI.LINE.INIT.command })
  })

  it("generates billing with the rest of a project once the templates write a billing provider", () => {
    expect(CLI.BILLING_GENERATION).toBe(CLI.GENERATION_VALUES.generation)
  })

  it("pins the landing videos, which import this file, to the same @saasyland/stack and points their types at its entry points", () => {
    const motionDependencies: Readonly<Record<string, string>> = motion.dependencies
    const rootDependencies: Readonly<Record<string, string>> = root.dependencies

    expect(motionDependencies[stack.name]).toBe(rootDependencies[stack.name])
    expect(motionTypes.compilerOptions.paths).toMatchObject({
      [stack.name]: [installed(stack.exports["."].types)],
      [`${stack.name}/cli`]: [installed(stack.exports["./cli"].types)],
    })
  })

  it("pins lucide-react, React and React DOM in the landing videos, which render the website's navigation and its icons, to the lowest versions the website accepts", () => {
    expect(VIDEO_SHARED_PACKAGES.map((name) => motion.dependencies[name])).toStrictEqual(
      VIDEO_SHARED_PACKAGES.map((name) => root.dependencies[name].replace(CARET_RANGE, "")),
    )
  })

  it("takes a buyer from activating the key to a first project, and lists every command that uses the key", () => {
    expect(CLI.SETUP_LINES).toStrictEqual([
      { command: `${CLI.PACKAGE_MANAGER.NPM.exec} ${CLI.RELEASE.SPEC} ${CLI.COMMAND.ACTIVATE}`, id: CLI.COMMAND.ACTIVATE },
      { command: CLI.LINE.INIT.command, id: CLI.COMMAND.INIT },
    ])
    expect(CLI.KEY_LINES).toStrictEqual([
      ...CLI.SETUP_LINES,
      { command: `${CLI.PACKAGE_MANAGER.NPM.exec} ${CLI.RELEASE.SPEC} ${CLI.COMMAND.WHOAMI}`, id: CLI.COMMAND.WHOAMI },
      { command: `${CLI.PACKAGE_MANAGER.NPM.exec} ${CLI.RELEASE.SPEC} ${CLI.COMMAND.DEACTIVATE}`, id: CLI.COMMAND.DEACTIVATE },
    ])
  })
})
