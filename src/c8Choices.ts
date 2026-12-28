export function choiceLabels(options?: string) {
  if (!options) return
  if (options === 'tf') return ['TRUE', 'FALSE', 'NOT GIVEN']
  if (options === 'yn') return ['YES', 'NO', 'NOT GIVEN']
  if (options.startsWith('roman'))
    return ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi'].slice(
      0,
      Number(options.slice(5))
    )
  return Array.from(options)
}
