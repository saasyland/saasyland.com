import type { ComponentProps, JSX, PropsWithChildren } from "react"

import { Body, Container, Head, Html, Preview, Tailwind, pixelBasedPreset } from "react-email"

const TAILWIND_CONFIG = { presets: [pixelBasedPreset] }

interface EmailLayoutProps extends Required<Pick<ComponentProps<typeof Html>, "lang">> {
  readonly preview: string
}

export const EmailLayout = ({ children, lang, preview }: PropsWithChildren<EmailLayoutProps>): JSX.Element => (
  <Html lang={lang}>
    <Tailwind config={TAILWIND_CONFIG}>
      <Head />
      <Body className="font-sans">
        <Preview>{preview}</Preview>
        <Container className="mx-auto px-5 py-10">{children}</Container>
      </Body>
    </Tailwind>
  </Html>
)
