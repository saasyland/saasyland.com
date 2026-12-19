import type { Folder, Item } from "fumadocs-core/page-tree"

export const folderIndexPage = ({ index, name }: Folder): Item | undefined => index && { ...index, name }

export const folderEntries = (folder: Folder): (Folder | Item)[] => folder.children.filter((node) => node.type !== "separator")

export const folderPages = (folder: Folder): Item[] =>
  folderEntries(folder).flatMap((entry) => {
    const page = entry.type === "folder" ? folderIndexPage(entry) : entry

    return page ? [page] : []
  })
