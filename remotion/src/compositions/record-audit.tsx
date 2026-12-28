import type { Remotion } from "../remotion.types"
import { Plate } from "../components/plate"
import { Audits } from "../components/record-audit/audits"

export function RecordAudit({ locale, messages, values }: Remotion["videoProps"]) {
  return (
    <Plate locale={locale} messages={messages}>
      <Audits values={values} />
    </Plate>
  )
}
