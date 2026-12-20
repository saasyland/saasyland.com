import { codeTokens } from "../../lib/course-tour-code"

interface CodeLineProps {
  readonly text: string
}

export function CodeLine({ text }: CodeLineProps) {
  return (
    <div className="h-4.75 whitespace-pre">
      {codeTokens(text).map((token) => (
        <span className={token.className} key={token.start}>
          {token.text}
        </span>
      ))}
    </div>
  )
}
