import type { JSX } from "react"

import { useTreeContext } from "fumadocs-ui/contexts/tree"

import { folderEntries } from "~/src/integrations/fumadocs/fumadocs.tree"

import { DocsMapEntry } from "~/src/presentation/components/custom/docs/docs-map-entry"
import { DocsMapTitle } from "~/src/presentation/components/custom/docs/docs-map-title"

export const DocsMap = (): JSX.Element => {
  const { full } = useTreeContext()
  const sections = full.children.filter((node) => node.type === "folder")

  return (
    <div className="gap-x-10 sm:columns-2 [&_a>span]:inline! [&_h3]:mt-0 [&_li]:my-1 [&_ul]:mt-2 [&>section]:break-inside-avoid [&>section]:pt-6">
      {sections.map((section) => (
        <section key={section.$id}>
          <h3>
            <DocsMapTitle folder={section} />
          </h3>
          <ul>
            {folderEntries(section).map((entry) => (
              <DocsMapEntry key={entry.$id} node={entry} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
