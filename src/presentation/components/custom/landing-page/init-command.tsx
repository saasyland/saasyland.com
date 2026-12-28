import type { JSX } from "react"

import { CLI } from "~/src/modules/_core/constants/cli"

import { InlineCode } from "~/src/presentation/components/custom/mdx/inline-code"

export const InitCommand = (): JSX.Element => (
  <InlineCode className="font-mono text-code text-foreground">{CLI.LINE.INIT.command}</InlineCode>
)
