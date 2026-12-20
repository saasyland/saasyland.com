import { LocaleSamples } from "../components/locale-format/locale-samples"
import { Plate } from "../components/plate"
import type { VideoProps } from "../props"

export function LocaleFormat({ locale, messages }: VideoProps) {
  return (
    <Plate locale={locale} messages={messages}>
      <LocaleSamples />
    </Plate>
  )
}
