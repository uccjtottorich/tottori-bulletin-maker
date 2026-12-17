// On phones, a missed move button should not silently delete the row.
export function confirmMeetingDelete() {
  const compact = window.matchMedia?.('(max-width: 800px), (pointer: coarse) and (max-width: 960px)').matches
  return !compact || window.confirm('この集会の行を削除しますか？')
}
