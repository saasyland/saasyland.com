import type { JSX } from "react"

import { useTreePath } from "fumadocs-ui/contexts/tree"

import { folderPages } from "~/src/integrations/fumadocs/fumadocs.tree"

import { DocsTreeLink } from "~/src/presentation/components/custom/docs/docs-tree-link"

export const SectionPages = (): JSX.Element | undefined => {
  const [section] = useTreePath()

  if (section?.type === "folder") {
    return (
      <ul className="[&_a>span]:inline! [&_li>span]:block [&_li>span]:text-fd-muted-foreground">
        {folderPages(section).map((page) => (
          <li key={page.$id}>
            <DocsTreeLink page={page} />
            {Boolean(page.description) && <span>{page.description}</span>}
          </li>
        ))}
      </ul>
    )
  }
}
