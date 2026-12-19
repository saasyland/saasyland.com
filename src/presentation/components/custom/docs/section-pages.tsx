import type { JSX } from "react"

import { useTreePath } from "@fumadocs/base-ui/contexts/tree"

import { folderPages } from "~/src/lib/docs-tree"

import { DocsTreeLink } from "~/src/presentation/components/custom/docs/docs-tree-link"

export const SectionPages = (): JSX.Element | undefined => {
  const [section] = useTreePath()

  if (section?.type !== "folder") {
    return
  }

  return (
    <ul className="[&_a>span]:inline! [&_li>span]:block [&_li>span]:text-fd-muted-foreground">
      {folderPages(section).map((page) => (
        <li key={page.$id}>
          <DocsTreeLink page={page} />
          {page.description !== undefined && <span>{page.description}</span>}
        </li>
      ))}
    </ul>
  )
}
