import type { ComponentProps, JSX } from "react"

import { Body, Container, Head, Html, Preview, Tailwind, pixelBasedPreset } from "react-email"
import { useLocale } from "use-intl"

const TAILWIND_CONFIG = { presets: [pixelBasedPreset] }

interface EmailLayoutProps extends ComponentProps<typeof Container> {
  readonly preview: string
}

export const EmailLayout = ({ preview, ...props }: EmailLayoutProps): JSX.Element => (
  <Html lang={useLocale()}>
    <Tailwind config={TAILWIND_CONFIG}>
      <Head />
      <Body className="font-sans">
        <Preview>{preview}</Preview>
        <Container className="mx-auto px-5 py-10" {...props} />
      </Body>
    </Tailwind>
  </Html>
)
