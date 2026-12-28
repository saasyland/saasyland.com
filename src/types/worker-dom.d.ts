declare global {
  interface Element {
    append(...nodes: readonly (Node | string)[]): void
    prepend(...nodes: readonly (Node | string)[]): void
  }
}

export {}
