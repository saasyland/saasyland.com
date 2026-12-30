import { useSyncExternalStore } from "react"

import { currentLandingDraft, receiveLandingDrafts } from "~/src/lib/landing/landing-draft"

export const useLandingPreviewDraft = () => useSyncExternalStore(receiveLandingDrafts, currentLandingDraft)
