import type { JSX } from "react"

import type { Person } from "~/src/presentation/components/custom/data-grid/__test__/fixtures/data-grid"

export const ChosenCount = ({ rows }: { readonly rows: readonly Person[] }): JSX.Element => <span>{`${String(rows.length)} chosen`}</span>
