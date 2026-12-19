import {
  type MessageFormatElement,
  isLiteralElement,
  isNumberElement,
  isPluralElement,
  isPoundElement,
  isSelectElement,
  isTagElement,
} from "@formatjs/icu-messageformat-parser"

const NUMBER_HYPHEN_WORD = /(?<![\p{L}\p{N}\-.,])\p{N}+-\p{L}+/gu

const HYPHEN_WORD = /^-\p{L}+/u

const problem = (compound: string): string =>
  `joins “${compound}” with an ordinary hyphen, where a line can break after the number; reword it so the number stands before its word`

const numberArguments = (node: MessageFormatElement): string[] => {
  if (isPoundElement(node)) {
    return ["#"]
  }

  return isNumberElement(node) ? [`{${node.value}, number}`] : []
}

const hyphenatedWords = (next: MessageFormatElement | undefined): string[] => {
  if (!next || !isLiteralElement(next)) {
    return []
  }

  return HYPHEN_WORD.exec(next.value) ?? []
}

export const numberHyphenProblems = (nodes: readonly MessageFormatElement[]): string[] =>
  nodes.flatMap((node, index) => {
    if (isLiteralElement(node)) {
      return [...node.value.matchAll(NUMBER_HYPHEN_WORD)].map(([compound]) => problem(compound))
    }

    if (isSelectElement(node) || isPluralElement(node)) {
      return Object.values(node.options).flatMap((option) => numberHyphenProblems(option.value))
    }

    if (isTagElement(node)) {
      return numberHyphenProblems(node.children)
    }

    return numberArguments(node).flatMap((argument) => hyphenatedWords(nodes[index + 1]).map((word) => problem(`${argument}${word}`)))
  })
