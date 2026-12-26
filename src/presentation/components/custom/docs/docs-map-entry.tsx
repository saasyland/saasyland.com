import type { JSX } from "react"

import type { Folder, Item } from "fumadocs-core/page-tree"

import { folderEntries } from "~/src/integrations/fumadocs/fumadocs.tree"

import { DocsMapTitle } from "~/src/presentation/components/custom/docs/docs-map-title"
import { DocsTreeLink } from "~/src/presentation/components/custom/docs/docs-tree-link"

export const DocsMapEntry = ({ node }: { readonly node: Folder | Item }): JSX.Element => {
  if (node.type === "page") {
    return (
      <li>
        <DocsTreeLink page={node} />
      </li>
    )
  }

  return (
    <li>
      <DocsMapTitle folder={node} />
      <ul>
        {folderEntries(node).map((entry) => (
          <DocsMapEntry key={entry.$id} node={entry} />
        ))}
      </ul>
    </li>
  )
}
