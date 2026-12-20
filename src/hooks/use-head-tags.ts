import { useEffect } from "react"

import { type RouterManagedTag, useHydrated, useTags } from "@tanstack/react-router"
import { DEV_STYLES_ATTR } from "@tanstack/router-core"

const useDevelopmentHeadTags = (): RouterManagedTag[] => {
  const tags = useTags()
  const isHydrated = useHydrated()

  useEffect(() => {
    if (!isHydrated) {
      return
    }

    for (const link of document.querySelectorAll(`link[${DEV_STYLES_ATTR}]`)) {
      link.remove()
    }
  }, [isHydrated])

  return isHydrated ? tags.filter(({ attrs }) => attrs?.[DEV_STYLES_ATTR] !== true) : tags
}

export const useHeadTags = import.meta.env.DEV ? useDevelopmentHeadTags : useTags
