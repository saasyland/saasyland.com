import { type JSX, useState } from "react"

import { MessageProbe } from "~/src/providers/__test__/fixtures/message-probe"
import { TranslationsProvider } from "~/src/providers/translations-provider"

export const RerenderingPage = (): JSX.Element => {
  const [count, setCount] = useState(0)

  return (
    <>
      <button
        onClick={() => {
          setCount(count + 1)
        }}
        type="button"
      >
        {count}
      </button>
      <TranslationsProvider>
        <MessageProbe message="errors.global.title" />
      </TranslationsProvider>
    </>
  )
}
