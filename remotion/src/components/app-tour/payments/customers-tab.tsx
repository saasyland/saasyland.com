import { useTranslations } from "use-intl/react"

import { Tab } from "../tab"

export function CustomersTab() {
  const t = useTranslations("navigation.payments.userTabs")

  return <Tab>{t("customers")}</Tab>
}
