import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { CLI } from "~/src/modules/_core/constants/cli"
import type { Cli } from "~/src/modules/_core/types/cli"

import { GeneratedTreeEntries } from "~/src/presentation/components/custom/product-pages/generated-tree-entries"

const GENERATED_TREE: readonly Cli["treeEntry"][] = [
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

export const GeneratedTree = (): JSX.Element => {
  const t = useTranslations("pages.tanstack-start.tree")

  return (
    <figure aria-label={t("label")} className="overflow-hidden rounded-lg border border-border bg-card">
      <p aria-hidden className="border-b border-border px-4 py-2.5 font-mono text-spec text-muted-foreground">
        {`${CLI.SCAFFOLD.DIR}/`}
      </p>
      <div className="px-4 py-4 md:px-5 md:py-5">
        <GeneratedTreeEntries entries={GENERATED_TREE} />
      </div>
    </figure>
  )
}
