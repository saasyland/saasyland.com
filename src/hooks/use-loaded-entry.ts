import { use } from "react"

import { loadOnce } from "~/src/lib/docs/load-once"

type Load<TValue> = () => Promise<TValue>

interface LoadedEntryOptions<TValue> {
  readonly cache: Map<string, Promise<TValue>>
  readonly entry: Load<TValue> | TValue
  readonly name: string
}

const isLoad = <TValue>(entry: Load<TValue> | TValue): entry is Load<TValue> => typeof entry === "function"

export const useLoadedEntry = <TValue>({ cache, entry, name }: LoadedEntryOptions<TValue>): TValue =>
  isLoad(entry) ? use(loadOnce({ cache, load: entry, name })) : entry
