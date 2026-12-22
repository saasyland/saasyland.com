import { QueryClient } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { expect, it } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"
import { renderWithRouter } from "~/src/platform/testing/lib/render"

import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { ACCOUNT_DELETION_NOTICES } from "~/src/presentation/components/custom/settings/account-deletion-consequences"
import { AccountDeletionRecords } from "~/src/presentation/components/custom/settings/account-deletion-records"

import recordsMessages from "~/messages/en-US/components.custom.account-deletion-records.json"
import { ROUTES } from "~/src/routes"

const PRIVACY_TAG = /<privacy>(?<link>.*)<\/privacy>/u

it("says which records the law keeps after deletion and links the privacy policy", () => {
  renderWithRouter({
    ui: (
      <IntlProvider locale="en-US" messages={{ components: { custom: { "account-deletion-records": recordsMessages } } }}>
        <ul>
          <AccountDeletionRecords />
        </ul>
      </IntlProvider>
    ),
  })
  const marked = formattedText({ message: recordsMessages.kept, values: { privacy: (chunks) => `<privacy>${chunks}</privacy>` } })
  const link = present(PRIVACY_TAG.exec(marked)?.groups?.["link"])

  expect(screen.getByRole("listitem")).toHaveTextContent(
    formattedText({ message: recordsMessages.kept, values: { privacy: (chunks) => chunks } }),
  )
  expect(screen.getByRole("link", { name: link })).toHaveAttribute("href", ROUTES.PRIVACY)
})

it("adds the records notice to the account deletion card without loading anything", async () => {
  const notice = ACCOUNT_DELETION_NOTICES.find(({ Notice }) => Notice === AccountDeletionRecords)

  await expect(notice?.load({ queryClient: new QueryClient() })).resolves.toBeUndefined()
})
