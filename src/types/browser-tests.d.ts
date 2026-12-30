declare global {
  // React's queue of boundaries to reveal: https://github.com/facebook/react/blob/v19.3.1/packages/react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInlineCompleteBoundary.js#L8
  var $RB: Node[] | undefined
  var e2eRecordFetch: (url: string, cache: string) => Promise<void>
  var e2eReportShown: () => Promise<void>
  var e2eReportWaitingError: () => Promise<void>
}

export {}
