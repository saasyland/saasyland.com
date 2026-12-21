import type { ComponentProps, JSX } from "react"

import { Body, Container, Head, Html, Preview, Tailwind, pixelBasedPreset } from "react-email"

const TAILWIND_CONFIG = { presets: [pixelBasedPreset] }

interface EmailLayoutProps extends ComponentProps<typeof Html> {
  readonly preview: string
}

export const EmailLayout = ({ children, preview, ...props }: EmailLayoutProps): JSX.Element => (
  <Html {...props}>
    <Tailwind config={TAILWIND_CONFIG}>
      <Head />
      <Body className="font-sans">
        <Preview>{preview}</Preview>
        <Container className="mx-auto px-5 py-10">{children}</Container>
      </Body>
    </Tailwind>
  </Html>
)
