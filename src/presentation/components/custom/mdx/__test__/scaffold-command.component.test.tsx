import { STACK_CHOICES, stackArguments, stackZodSchemas } from "@saasyland/stack"
import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { CLI } from "~/src/modules/_core/constants/cli"

import { resolveCliAnswers } from "~/src/lib/cli/cli"

import { ScaffoldCommand } from "~/src/presentation/components/custom/mdx/scaffold-command"

const CONTINUED_LINE = " \\\n  "

const answerArgument = ({ choiceId, optionId }: { readonly choiceId: string; readonly optionId: string }): string =>
  stackArguments(stackZodSchemas.flags.out.parse({ [choiceId]: optionId })).join(" ")

describe(ScaffoldCommand, () => {
  it("prints the command the configurator opens on, one flag per continued line, each for an option the templates generate, for every question its answers ask", () => {
    render(<ScaffoldCommand />)

    const code = screen.getByText((_, element) => element?.tagName === "CODE")
    const [command, ...flags] = code.textContent.split(CONTINUED_LINE)
    const opening = resolveCliAnswers({ selection: {}, supported: CLI.TEMPLATE_SUPPORT.choices })
    const answered = STACK_CHOICES.filter((choice) => Boolean(opening[choice.id]))

    expect(code.closest("pre")).toBeInTheDocument()
    expect(command).toBe(`${CLI.PACKAGE_MANAGER.BUN.exec} ${CLI.RELEASE.SPEC} ${CLI.COMMAND.INIT} ${CLI.SCAFFOLD.DIR}`)
    expect(flags).toHaveLength(answered.length)

    for (const [index, choice] of answered.entries()) {
      const supported: readonly string[] = CLI.TEMPLATE_SUPPORT.choices[choice.id]
      const generated = choice.options.filter((option) => supported.includes(option.id))

      expect(generated.map((option) => answerArgument({ choiceId: choice.id, optionId: option.id }))).toContain(flags[index])
    }
  })
})
