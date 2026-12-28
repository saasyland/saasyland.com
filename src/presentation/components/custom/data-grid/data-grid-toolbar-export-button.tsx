import type { JSX, PropsWithChildren } from "react"

import { useMutation } from "@tanstack/react-query"
import { Download } from "lucide-react"
import { toast } from "sonner"

import { csvOfRows } from "~/src/integrations/tanstack-table/table.columns"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { CSV } from "~/src/modules/_core/constants/csv"

import { useDataGridTable } from "~/src/hooks/data-grid/use-data-grid-table"
import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { downloadFile } from "~/src/lib/files/download"
import { isoDate } from "~/src/lib/time/iso-date"

import { Button, type ButtonVariantProps } from "~/src/presentation/components/shadcn/button"

export const DataGridToolbarExportButton = ({
  children,
  rows,
  size,
}: PropsWithChildren<{
  readonly rows: () => Promise<readonly Table["row"][]>
  readonly size: NonNullable<ButtonVariantProps["size"]>
}>): JSX.Element => {
  const {
    meta: { id },
    table,
  } = useDataGridTable()
  const errorMessage = useErrorMessage()
  const exporting = useMutation({
    mutationFn: async () => {
      const content = csvOfRows({ rows: await rows(), table })
      downloadFile({ content, fileName: `${id}-${isoDate(new Date())}.csv`, type: CSV.MEDIA_TYPE })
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
