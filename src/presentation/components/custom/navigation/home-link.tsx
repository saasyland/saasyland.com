import type { ComponentProps, JSX, MouseEvent } from "react"

import { Link, useRouter } from "@tanstack/react-router"

import { holdScrollAnchoring, travelScroll } from "~/src/lib/browser/travel-scroll"
import { opensElsewhere } from "~/src/lib/navigation/opens-elsewhere"

import { Wordmark } from "~/src/presentation/components/custom/navigation/wordmark"

import { ROUTES } from "~/src/routes"

export const HomeLink = ({ onClick }: Readonly<Pick<ComponentProps<"a">, "onClick">>): JSX.Element => {
  const router = useRouter()

  const returnToTop = (event: MouseEvent<HTMLAnchorElement>): void => {
    onClick?.(event)

    const { hash, pathname } = router.state.location
    if (pathname !== ROUTES.HOME || opensElsewhere(event)) {
      return
    }

    event.preventDefault()
    holdScrollAnchoring()
    globalThis.scrollTo({ behavior: travelScroll().behavior, top: 0 })

    if (hash.length === 0) {
      return
    }

    void router.navigate({ replace: true, resetScroll: false, to: ROUTES.HOME })
  }

  return (
    <Link
      className="rounded-sm py-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
      onClick={returnToTop}
      to={ROUTES.HOME}
    >
      <Wordmark />
    </Link>
  )
}
