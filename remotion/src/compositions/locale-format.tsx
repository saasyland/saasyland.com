import type { Remotion } from "../remotion.types"
import { LocaleSamples } from "../components/locale-format/locale-samples"
import { Plate } from "../components/plate"

export function LocaleFormat({ locale, messages }: Remotion["videoProps"]) {
  return (
    <Plate locale={locale} messages={messages}>
      <LocaleSamples />
    </Plate>
  )
}
