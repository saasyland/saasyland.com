import { Designer } from "../components/page-designer/designer"
import { Plate } from "../components/plate"
import type { VideoProps } from "../props"

export function PageDesigner({ locale, messages }: VideoProps) {
  return (
    <Plate hasSeam={false} locale={locale} messages={messages}>
      <Designer />
    </Plate>
  )
}
