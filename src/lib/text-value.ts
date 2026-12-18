export const textValueProps = ({
  children,
  textValue,
}: {
  readonly children: unknown
  readonly textValue: string | undefined
}): { readonly textValue?: string } => {
  if (textValue !== undefined) {
    return { textValue }
  }

  if (typeof children === "string" || typeof children === "number") {
    return { textValue: String(children) }
  }

  return {}
}
