import { useRef, useState } from "react"
import { flushSync } from "react-dom"

export const useFormConfirmation = () => {
  const ref = useRef<HTMLOutputElement>(null)
  const [message, setMessage] = useState("")

  return {
    clear: (): void => {
      setMessage("")
    },

    confirm: (text: string): void => {
      flushSync(() => {
        setMessage(text)
      })
      ref.current?.focus()
    },

    message,
    ref,
  }
}
