import { CostComparison } from "../components/cost-curve/cost-comparison"
import { Plate } from "../components/plate"
import type { VideoProps } from "../props"

export function CostCurve({ locale, messages, values }: VideoProps) {
  return (
    <Plate locale={locale} messages={messages}>
      <CostComparison authCost={values.authCost} />
    </Plate>
  )
}
