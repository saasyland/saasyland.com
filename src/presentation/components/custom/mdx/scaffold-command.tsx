import type { JSX } from "react"

import { stackArguments } from "@saasyland/stack"
import defaultMdxComponents from "fumadocs-ui/mdx"

import { CLI } from "~/src/modules/_core/constants/cli"

import { resolveCliAnswers } from "~/src/lib/cli/cli"

const CONTINUED_LINE = " \\\n  "

const OPENING_FLAGS = stackArguments(resolveCliAnswers({ selection: {}, supported: CLI.TEMPLATE_SUPPORT.choices }))

export const ScaffoldCommand = (): JSX.Element => (
  <defaultMdxComponents.pre>
    <code>
      {[`${CLI.PACKAGE_MANAGER.BUN.exec} ${CLI.RELEASE.SPEC} ${CLI.COMMAND.INIT} ${CLI.SCAFFOLD.DIR}`, ...OPENING_FLAGS].join(
        CONTINUED_LINE,
      )}
    </code>
  </defaultMdxComponents.pre>
)
