import { Plate } from "../components/plate"
import { Audits } from "../components/record-audit/audits"
import type { VideoProps } from "../props"

export function RecordAudit({ locale, messages, values }: VideoProps) {
  return (
    <Plate locale={locale} messages={messages}>
      <Audits values={values} />
    </Plate>
  )
}
