export const selectedOption = <TOption extends string>({
  fallback,
  key,
  options,
}: {
  readonly fallback: TOption
  readonly key: unknown
  readonly options: readonly TOption[]
}): TOption => options.find((option) => option === key) ?? fallback
