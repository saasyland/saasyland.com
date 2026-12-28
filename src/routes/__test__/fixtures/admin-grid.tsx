import { screen, waitFor, within } from "@testing-library/react"
import type userEvent from "@testing-library/user-event"
import { expect, vi } from "vite-plus/test"

import { matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { downloadFile } from "~/src/lib/files/download"
import { present } from "~/src/lib/testing/lib/present"

import gridMessages from "~/messages/en-US/components.custom.data-grid.json"

const { toolbar } = gridMessages

type User = ReturnType<typeof userEvent.setup>

export const cellsOf = (row: HTMLElement): string[] =>
  within(row)
    .getAllByRole("cell", { hidden: true })
    .map((cell) => matchedText(cell.textContent))

export const bodyRows = (): HTMLElement[] => screen.getAllByRole("row", { hidden: true }).slice(1)

export const showColumn = async ({ name, user }: { readonly name: string; readonly user: User }): Promise<void> => {
  await user.click(screen.getByRole("button", { name: toolbar.columns }))
  await user.click(screen.getByRole("menuitemcheckbox", { name }))
  await user.keyboard("{Escape}")
  await waitFor(() => {
    expect(screen.queryByRole("menu")).not.toBeInTheDocument()
  })
}

export const exportedLines = async (user: User): Promise<string[]> => {
  await user.click(screen.getByRole("button", { name: toolbar.export }))
  await waitFor(() => {
    expect(downloadFile).toHaveBeenCalledOnce()
  })
  const [content] = vi.mocked(downloadFile).mock.calls.map(([file]) => file.content)

  expect(content).toMatch(/^\uFEFF/u)

  return present(content).trim().split("\r\n")
}
