import { useState } from "react"

export const useSearchDraft = (committed?: string) => {
  const [draft, setDraft] = useState<string>()
  const [lastCommitted, setLastCommitted] = useState(committed)

  if (committed !== lastCommitted) {
    setLastCommitted(committed)
    if (!committed) {
      setDraft(undefined)
    }
  }

  return { draft: draft ?? committed ?? "", setDraft }
}
