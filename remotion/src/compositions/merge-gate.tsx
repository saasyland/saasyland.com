import { MergeTrack } from "../components/merge-gate/merge-track"
import { Plate } from "../components/plate"
import type { VideoProps } from "../props"

export function MergeGate({ locale, messages }: VideoProps) {
  return (
    <Plate locale={locale} messages={messages}>
      <MergeTrack />
    </Plate>
  )
}
