import { useState } from "react"

export const useSearchDraft = (committed: string | undefined) => {
  const [draft, setDraft] = useState<string>()
  const [lastCommitted, setLastCommitted] = useState(committed)

  if (committed !== lastCommitted) {
    setLastCommitted(committed)
    if (committed === undefined) {
      setDraft(undefined)
    }
  }

  return { draft: draft ?? committed ?? "", setDraft }
}
