declare global {
  interface Navigator {
    readonly userAgentData?: { readonly platform: string }
  }
}

export {}
