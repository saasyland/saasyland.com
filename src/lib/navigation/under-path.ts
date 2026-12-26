export const isUnderPath = ({ parent, path }: { readonly parent: string; readonly path: string }): boolean =>
  path === parent || path.startsWith(`${parent}/`)
