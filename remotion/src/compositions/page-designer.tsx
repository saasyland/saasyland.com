import type { Remotion } from "../remotion.types"
import { Designer } from "../components/page-designer/designer"
import { Plate } from "../components/plate"

export function PageDesigner({ locale, messages }: Remotion["videoProps"]) {
  return (
    <Plate hasSeam={false} locale={locale} messages={messages}>
      <Designer />
    </Plate>
  )
}
