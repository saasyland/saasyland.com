import type { JSX } from "react"

import { CLI_INIT_COMMAND } from "~/src/data/cli"

import { InlineCode } from "~/src/presentation/components/custom/mdx/inline-code"

export const InitCommand = (): JSX.Element => <InlineCode className="font-mono text-code text-foreground">{CLI_INIT_COMMAND}</InlineCode>

export const INIT_COMMAND_TAGS = { command: (): JSX.Element => <InitCommand /> }
