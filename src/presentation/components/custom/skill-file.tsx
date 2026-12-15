import { type JSX, use } from "react"

import { InlineCode } from "~/src/presentation/components/custom/inline-code"

const SKILL_FILES = "skillFiles"

const loaded = new Map<string, Promise<Readonly<Record<string, string>>>>()

const loadSkillFiles = (): Promise<Readonly<Record<string, string>>> => {
  const pending = loaded.get(SKILL_FILES) ?? import("virtual:repository-tables/skills").then(({ skillFiles }) => skillFiles)
  loaded.set(SKILL_FILES, pending)

  return pending
}

export const SkillFile = ({ name }: { readonly name: string }): JSX.Element => {
  const source = use(loadSkillFiles())[name] ?? ""

  return (
    <details className="my-6 rounded-lg border border-fd-border">
      <summary className="cursor-pointer px-4 py-3">
        <InlineCode>{`.agents/skills/${name}/SKILL.md`}</InlineCode>
      </summary>
      <pre className="m-0 border-t border-fd-border p-4 text-spec break-words whitespace-pre-wrap">
        <code>{source}</code>
      </pre>
    </details>
  )
}
