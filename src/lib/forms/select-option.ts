import type { Key } from "react-aria-components"

export const selectedOption = <TOption extends string>({
  fallback,
  key,
  options,
}: {
  readonly fallback: TOption
  readonly key: Key | null
  readonly options: readonly TOption[]
}): TOption => options.find((option) => option === key) ?? fallback
