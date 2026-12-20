import { CoverageTerminal } from "../components/coverage-run/coverage-terminal"
import { Plate } from "../components/plate"
import type { VideoProps } from "../props"

export function CoverageRun({ locale, messages }: VideoProps) {
  return (
    <Plate className="bg-card" locale={locale} messages={messages}>
      <CoverageTerminal />
    </Plate>
  )
}
