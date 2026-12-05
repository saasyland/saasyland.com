import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { SCAFFOLD_DIR } from "~/src/data/cli"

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

interface TreeEntry {
  readonly children?: readonly TreeEntry[]
  readonly name: string
  readonly note?: TreeNote
}

const GENERATED_TREE: readonly TreeEntry[] = [
  { name: ".github/workflows/", note: "workflows" },
  {
    children: [
      { name: "blog/", note: "blog" },
      { name: "docs/", note: "docs" },
    ],
    name: "content/",
  },
  { name: "e2e/", note: "e2e" },
  { name: "messages/", note: "messages" },
  { name: "patches/", note: "patches" },
  { name: "public/" },
  { name: "scripts/", note: "scripts" },
  {
    children: [
      { name: "integrations/", note: "integrations" },
      { name: "modules/", note: "modules" },
      { name: "presentation/", note: "presentation" },
      { name: "routes/", note: "routes" },
      { name: "data/  hooks/  lib/  platform/  providers/  types/" },
      { name: "router.tsx  routes.ts  server.ts" },
    ],
    name: "src/",
  },
  { name: "AGENTS.md", note: "agents" },
  { name: "README.md" },
  { name: "package.json" },
  { name: "saasyland.json", note: "manifest" },
  { name: "vite.config.ts" },
  { name: "wrangler.jsonc" },
]

const ROW_CLASSNAMES = ["md:grid-cols-[13rem_minmax(0,1fr)]", "md:grid-cols-[11.6875rem_minmax(0,1fr)]"] as const

const TreeEntries = ({ depth = 0, entries }: { readonly depth?: number; readonly entries: readonly TreeEntry[] }): JSX.Element => {
  const t = useTranslations("pages.tanstack-start.tree.entries")

  return (
    <ul className="flex flex-col gap-1.5">
      {entries.map(({ children, name, note }) => (
        <li key={name}>
          <p className={cn("grid items-baseline gap-x-4 gap-y-0.5", ROW_CLASSNAMES[depth])}>
            <code className={cn("font-mono text-spec text-foreground", { "md:col-span-2": note === undefined })}>{name}</code>
            {note !== undefined && <span className="text-spec text-pretty text-muted-foreground">{t(note)}</span>}
          </p>
          {children !== undefined && (
            <div className="mt-1.5 ml-1 border-l border-border pl-4">
              <TreeEntries depth={depth + 1} entries={children} />
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}

export const GeneratedTree = (): JSX.Element => {
  const t = useTranslations("pages.tanstack-start.tree")

  return (
    <figure aria-label={t("label")} className="overflow-hidden rounded-lg border border-border bg-card">
      <p aria-hidden className="border-b border-border px-4 py-2.5 font-mono text-spec text-muted-foreground">
        {`${SCAFFOLD_DIR}/`}
      </p>
      <div className="px-4 py-4 md:px-5 md:py-5">
        <TreeEntries entries={GENERATED_TREE} />
      </div>
    </figure>
  )
}
