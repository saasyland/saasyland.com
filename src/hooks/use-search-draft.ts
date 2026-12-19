import { useState } from "react"

export const useSearchDraft = (committed = "") => {
  const [draft, setDraft] = useState<string>()
  const [lastCommitted, setLastCommitted] = useState(committed)

  if (committed !== lastCommitted) {
    setLastCommitted(committed)
    if (committed.length === 0) {
      setDraft(undefined)
    }
  }

  return { draft: draft ?? committed, setDraft }
}
