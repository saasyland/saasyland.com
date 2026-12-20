import { UserPlus } from "lucide-react"
import { interpolate, useCurrentFrame } from "remotion"
import { useTranslations } from "use-intl/react"

import { SEARCH, typedText } from "../../lib/app-tour"
import { USERS, USERS_TOTAL } from "../../lib/app-tour-users"
import { CLAMP, EASE } from "../../timing"
import { Button } from "./button"
import { DataGrid } from "./data-grid"
import { GridHeader } from "./grid-header"
import { HeaderCell } from "./header-cell"
import { CustomersTab } from "./payments/customers-tab"
import { SearchField } from "./search-field"
import { Tab } from "./tab"
import { UserRow } from "./user-row"

const COLUMNS = "grid-cols-[20px_minmax(0,1fr)_110px_120px_170px_150px_24px]"
const ROW_HEIGHT = 60

const MATCHES = USERS.filter((user) => user.name.toLowerCase().includes(SEARCH.TYPED))

export function UsersScene() {
  const t = useTranslations()
  const frame = useCurrentFrame()
  const isFocused = frame >= SEARCH.CLICK
  const unmatched = interpolate(frame, [SEARCH.FILTER, SEARCH.FILTERED], [1, 0], { easing: EASE.OUT, ...CLAMP })

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-1">
        <div className="text-statement">{t("pages.admin.users.title")}</div>
        <div className="text-body-sm text-muted-foreground">{t("pages.admin.users.description")}</div>
      </div>
      <div className="mt-5 flex gap-6 border-b text-body-sm">
        <Tab isActive>{t("navigation.auth.userTabs.allUsers")}</Tab>
        <CustomersTab />
      </div>
      <div className="mt-8 mb-5 flex justify-end">
        <Button variant="primary">
          <UserPlus />
          {t("pages.admin.users.actions.addUser")}
        </Button>
      </div>

      <DataGrid
        header={
          <GridHeader className={COLUMNS}>
            <HeaderCell isSortable>{t("pages.admin.users.table.headers.user")}</HeaderCell>
            <HeaderCell isSortable>{t("pages.admin.users.table.headers.role")}</HeaderCell>
            <HeaderCell isSortable>{t("pages.admin.users.table.headers.status")}</HeaderCell>
            <HeaderCell isSortable>{t("pages.admin.users.table.headers.emailVerified")}</HeaderCell>
            <HeaderCell isSortable>{t("pages.admin.users.table.headers.createdAt")}</HeaderCell>
          </GridHeader>
        }
        search={
          <SearchField
            hasCaret={isFocused && Math.floor(frame / SEARCH.BLINK) % 2 === 0}
            isFocused={isFocused}
            placeholder={t("pages.admin.users.table.search")}
            value={typedText({ frame, start: SEARCH.TYPING, text: SEARCH.TYPED })}
          />
        }
        total={frame >= SEARCH.FILTER ? MATCHES.length : USERS_TOTAL}
      >
        {USERS.map((user) => {
          const presence = MATCHES.includes(user) ? 1 : unmatched

          return (
            <div className="overflow-hidden" key={user.email} style={{ height: ROW_HEIGHT * presence, opacity: presence }}>
              <UserRow className={COLUMNS} user={user} />
            </div>
          )
        })}
      </DataGrid>
    </div>
  )
}
