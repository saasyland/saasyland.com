import { addAll } from "~/src/lib/programs/add-all"

export const closureOf = ({
  entries,
  importsOf,
}: {
  readonly entries: readonly string[]
  readonly importsOf: (file: string) => Iterable<string>
}): ReadonlySet<string> => {
  const files = new Set(entries)
  for (const file of files) {
    addAll({ items: importsOf(file), to: files })
  }

  return files
}
