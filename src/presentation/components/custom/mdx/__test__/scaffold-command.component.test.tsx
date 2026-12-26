import { STACK_CHOICES, stackArguments, stackZodSchemas } from "@saasyland/stack"
import { render, screen } from "@testing-library/react"
import { expect, it } from "vite-plus/test"

import { CLI_TEMPLATE_SUPPORT, PACKAGE_MANAGER, SCAFFOLD_TARGET } from "~/src/data/cli"

import { resolveCliAnswers } from "~/src/lib/cli/cli"

import { ScaffoldCommand } from "~/src/presentation/components/custom/mdx/scaffold-command"

const CONTINUED_LINE = " \\\n  "

const answerArgument = ({ choiceId, optionId }: { readonly choiceId: string; readonly optionId: string }): string =>
  stackArguments(stackZodSchemas.flags.out.parse({ [choiceId]: optionId })).join(" ")

it("prints the command the configurator opens on, one flag per continued line, each for an option the templates generate, for every question its answers ask", () => {
  render(<ScaffoldCommand />)

  const code = screen.getByText((_, element) => element?.tagName === "CODE")
  const [command, ...flags] = code.textContent.split(CONTINUED_LINE)
  const opening = resolveCliAnswers({ selection: {}, supported: CLI_TEMPLATE_SUPPORT.choices })
  const answered = STACK_CHOICES.filter((choice) => opening[choice.id] !== undefined)

  expect(code.closest("pre")).toBeInTheDocument()
  expect(command).toBe(`${PACKAGE_MANAGER.BUN.exec} ${SCAFFOLD_TARGET}`)
  expect(flags).toHaveLength(answered.length)

  for (const [index, choice] of answered.entries()) {
    const supported: readonly string[] = CLI_TEMPLATE_SUPPORT.choices[choice.id]
    const generated = choice.options.filter((option) => supported.includes(option.id))

    expect(generated.map((option) => answerArgument({ choiceId: choice.id, optionId: option.id }))).toContain(flags[index])
  }
})
