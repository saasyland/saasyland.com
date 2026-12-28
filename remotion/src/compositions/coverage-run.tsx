import type { Remotion } from "../remotion.types"
import { CoverageTerminal } from "../components/coverage-run/coverage-terminal"
import { Plate } from "../components/plate"

export function CoverageRun({ locale, messages }: Remotion["videoProps"]) {
  return (
    <Plate className="bg-card" locale={locale} messages={messages}>
      <CoverageTerminal />
    </Plate>
  )
}
