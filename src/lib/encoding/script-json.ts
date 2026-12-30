export const toScriptJson = (value: object | string): string =>
  JSON.stringify(value)
    .replaceAll("<", String.raw`\u003c`)
    .replaceAll(">", String.raw`\u003e`)
    .replaceAll("&", String.raw`\u0026`)
    .replaceAll("\u2028", String.raw`\u2028`)
    .replaceAll("\u2029", String.raw`\u2029`)

export const scriptCall = <TOptions extends object>({
  options,
  run,
}: {
  readonly options: TOptions
  readonly run: (options: TOptions) => void
}): string => `(${run.toString()})(${toScriptJson(options)})`
