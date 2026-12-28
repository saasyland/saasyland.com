import type { TERMINAL } from "~/src/modules/_core/constants/terminal"

export interface Terminal {
  line: { readonly kind: (typeof TERMINAL.LINE_KIND)[keyof typeof TERMINAL.LINE_KIND]; readonly text: string }
}
