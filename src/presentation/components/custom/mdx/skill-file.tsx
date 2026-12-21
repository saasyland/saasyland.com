import { type JSX, use } from "react"

import { AGENTS_SKILLS, SKILL_FILE } from "~/src/platform/toolchain/skills"

import { loadSkillFiles } from "~/src/lib/skill-files"

import { InlineCode } from "~/src/presentation/components/custom/inline-code"

export const SkillFile = ({ name }: { readonly name: string }): JSX.Element => {
  const source = use(loadSkillFiles())[name] ?? ""

  return (
    <details className="my-6 rounded-lg border border-fd-border">
      <summary className="cursor-pointer px-4 py-3">
        <InlineCode>{`${AGENTS_SKILLS}/${name}/${SKILL_FILE}`}</InlineCode>
      </summary>
      <pre className="m-0 border-t border-fd-border p-4 text-spec wrap-break-word whitespace-pre-wrap">
        <code>{source}</code>
      </pre>
    </details>
  )
}
