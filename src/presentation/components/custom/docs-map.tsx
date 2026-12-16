import type { JSX, ReactNode } from "react"

import { useTreeContext, useTreePath } from "@fumadocs/base-ui/contexts/tree"
import type { Folder, Item } from "fumadocs-core/page-tree"

import { localizeHref } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

const MAP_CLASS_NAME =
  "gap-x-10 sm:columns-2 [&_a>span]:inline! [&_h3]:mt-0 [&_li]:my-1 [&_ul]:mt-2 [&>section]:break-inside-avoid [&>section]:pt-6"
const SECTION_PAGES_CLASS_NAME = "[&_a>span]:inline! [&_li>span]:block [&_li>span]:text-fd-muted-foreground"

const indexPageOf = (folder: Folder): Item[] => (folder.index === undefined ? [] : [{ ...folder.index, name: folder.name }])

const entriesOf = (folder: Folder): (Folder | Item)[] => folder.children.flatMap((node) => (node.type === "separator" ? [] : [node]))

const pagesOf = (folder: Folder): Item[] => entriesOf(folder).flatMap((entry) => (entry.type === "folder" ? indexPageOf(entry) : [entry]))

const PageLink = ({ page }: { readonly page: Item }): JSX.Element => (
  <a href={localizeHref({ href: page.url, locale: getCurrentLocale() })}>{page.name}</a>
)

const FolderTitle = ({ folder }: { readonly folder: Folder }): ReactNode => {
  if (folder.index === undefined) {
    return folder.name
  }

  return <PageLink page={{ ...folder.index, name: folder.name }} />
}

const MapEntry = ({ node }: { readonly node: Folder | Item }): JSX.Element => {
  if (node.type === "page") {
    return (
      <li>
        <PageLink page={node} />
      </li>
    )
  }

  return (
    <li>
      <FolderTitle folder={node} />
      <ul>
        {entriesOf(node).map((entry) => (
          <MapEntry key={entry.$id} node={entry} />
        ))}
      </ul>
    </li>
  )
}

export const DocsMap = (): JSX.Element => {
  const { full } = useTreeContext()
  const sections = full.children.flatMap((node) => (node.type === "folder" ? [node] : []))

  return (
    <div className={MAP_CLASS_NAME}>
      {sections.map((section) => (
        <section key={section.$id}>
          <h3>
            <FolderTitle folder={section} />
          </h3>
          <ul>
            {entriesOf(section).map((entry) => (
              <MapEntry key={entry.$id} node={entry} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

export const SectionPages = (): JSX.Element | undefined => {
  const [section] = useTreePath()

  if (section?.type !== "folder") {
    return
  }

  return (
    <ul className={SECTION_PAGES_CLASS_NAME}>
      {pagesOf(section).map((page) => (
        <li key={page.$id}>
          <PageLink page={page} />
          {page.description !== undefined && <span>{page.description}</span>}
        </li>
      ))}
    </ul>
  )
}
