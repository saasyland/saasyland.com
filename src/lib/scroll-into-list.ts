const LIST_OFFSET_RATIO = 3

export const scrollIntoList = (item: HTMLElement | null): void => {
  const list = item?.parentElement
  if (item && list) {
    list.scrollTop = item.offsetTop - list.clientHeight / LIST_OFFSET_RATIO
  }
}
