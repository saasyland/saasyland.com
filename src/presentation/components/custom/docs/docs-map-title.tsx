import type { ReactNode } from "react"

import type { Folder } from "fumadocs-core/page-tree"

import { folderIndexPage } from "~/src/integrations/fumadocs/fumadocs.tree"

import { DocsTreeLink } from "~/src/presentation/components/custom/docs/docs-tree-link"

export const DocsMapTitle = ({ folder }: { readonly folder: Folder }): ReactNode => {
  const page = folderIndexPage(folder)
  if (page) {
    return <DocsTreeLink page={page} />
  }

  return folder.name
}
