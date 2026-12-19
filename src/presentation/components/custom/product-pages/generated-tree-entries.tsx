import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { cn } from "~/src/lib/cn"

type TreeNote =
  | "agents"
  | "blog"
  | "docs"
  | "e2e"
  | "integrations"
  | "manifest"
  | "messages"
  | "modules"
  | "patches"
  | "presentation"
  | "routes"
  | "scripts"
  | "workflows"

interface PlainEntry {
  readonly children?: readonly TreeEntry[]
  readonly name: string
}

interface NotedEntry extends PlainEntry {
  readonly note: TreeNote
}

export type TreeEntry = NotedEntry | PlainEntry

const ROW_CLASSNAMES = ["md:grid-cols-[13rem_minmax(0,1fr)]", "md:grid-cols-[11.6875rem_minmax(0,1fr)]"] as const

export const GeneratedTreeEntries = ({
  depth = 0,
  entries,
}: {
  readonly depth?: number
  readonly entries: readonly TreeEntry[]
}): JSX.Element => {
  const t = useTranslations("pages.tanstack-start.tree.entries")

  return (
    <ul className="flex flex-col gap-1.5">
      {entries.map((entry) => (
        <li key={entry.name}>
          <p className={cn("grid items-baseline gap-x-4 gap-y-0.5", ROW_CLASSNAMES[depth])}>
            <code className="font-mono text-spec text-foreground md:only:col-span-2">{entry.name}</code>
            {"note" in entry && <span className="text-spec text-pretty text-muted-foreground">{t(entry.note)}</span>}
          </p>
          {entry.children && (
            <div className="mt-1.5 ml-1 border-l border-border pl-4">
              <GeneratedTreeEntries depth={depth + 1} entries={entry.children} />
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}
