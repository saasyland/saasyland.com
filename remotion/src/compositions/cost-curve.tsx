import type { Remotion } from "../remotion.types"
import { CostComparison } from "../components/cost-curve/cost-comparison"
import { Plate } from "../components/plate"

export function CostCurve({ locale, messages, values }: Remotion["videoProps"]) {
  return (
    <Plate locale={locale} messages={messages}>
      <CostComparison authCost={values.authCost} />
    </Plate>
  )
}
