import { type JSX, type PropsWithChildren, useState } from "react"

import { FocusScope } from "react-aria/FocusScope"
import { UNSAFE_PortalProvider as PortalProvider } from "react-aria/PortalProvider"
import { useTranslations } from "use-intl/react"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"

import { hideOutsideWhileOpen, mobileMenuPanel, returnFocusToMenuButton } from "~/src/lib/navigation/mobile-menu"

export const MobileMenuPanel = ({ children }: Readonly<PropsWithChildren>): JSX.Element => {
  const [isOpen, setIsOpen] = useState(false)

  const t = useTranslations("components.custom.navigation")

  return (
    <dialog
      aria-label={t("menu")}
      aria-modal
      className="fixed inset-x-0 top-locale-banner bottom-0 m-0 hidden size-auto flex-col overflow-visible border-0 bg-transparent p-0 text-foreground open:flex"
      id={ELEMENT_IDS.SITE_MENU}
      onToggle={(event) => {
        const isOpening = event.newState === "open"
        setIsOpen(isOpening)
        if (isOpening) {
          return
        }

        returnFocusToMenuButton(event.currentTarget)
      }}
      popover="auto"
      ref={hideOutsideWhileOpen}
    >
      <FocusScope contain={isOpen}>
        <PortalProvider getContainer={mobileMenuPanel}>{children}</PortalProvider>
      </FocusScope>
    </dialog>
  )
}
