import type { Remotion } from "../remotion.types"
import { MergeTrack } from "../components/merge-gate/merge-track"
import { Plate } from "../components/plate"

export function MergeGate({ locale, messages }: Remotion["videoProps"]) {
  return (
    <Plate locale={locale} messages={messages}>
      <MergeTrack />
    </Plate>
  )
}
