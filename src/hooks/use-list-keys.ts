import { useState } from "react"

export interface ListKeys {
  readonly keys: readonly string[]
  readonly removeKey: (index: number) => void
}

const newKeys = (count: number): string[] => Array.from({ length: count }, () => crypto.randomUUID())

export const useListKeys = (count: number): ListKeys => {
  const [keys, setKeys] = useState<readonly string[]>(() => newKeys(count))

  if (keys.length < count) {
    setKeys([...keys, ...newKeys(count - keys.length)])
  }

  return {
    keys: keys.slice(0, count),

    removeKey: (index) => {
      setKeys(keys.toSpliced(index, 1))
    },
  }
}
