import type { JSX, ReactNode } from "react"

import { useMutation } from "@tanstack/react-query"
import { Download } from "lucide-react"
import { toast } from "sonner"

import { csvOfRows } from "~/src/integrations/tanstack-table/table.columns"
import type { DataGridRow, DataGridTableInstance } from "~/src/integrations/tanstack-table/table.types"

import { CSV_MEDIA_TYPE } from "~/src/modules/_core/constants/csv"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { downloadFile } from "~/src/lib/download"

import { Button, type ButtonVariantProps } from "~/src/presentation/components/shadcn/button"

const ISO_DAY_LENGTH = "YYYY-MM-DD".length

export const DataGridToolbarExportButton = <TData extends DataGridRow>({
  children,
  id,
  rows,
  size,
  table,
}: {
  readonly children: ReactNode
  readonly id: string
  readonly rows: () => Promise<readonly TData[]>
  readonly size: NonNullable<ButtonVariantProps["size"]>
  readonly table: DataGridTableInstance<TData>
}): JSX.Element => {
  const errorMessage = useErrorMessage()
  const exporting = useMutation({
    mutationFn: async () => {
      const content = csvOfRows({ rows: await rows(), table })
      downloadFile({ content, fileName: `${id}-${new Date().toISOString().slice(0, ISO_DAY_LENGTH)}.csv`, type: CSV_MEDIA_TYPE })
    },

    onError: (error) => {
      toast.error(errorMessage(error))
    },
  })

  return (
    <Button
      isPending={exporting.isPending}
      onPress={() => {
        exporting.mutate()
      }}
      size={size}
      variant="outline"
    >
      <Download aria-hidden />
      {children}
    </Button>
  )
}
