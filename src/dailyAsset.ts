export function asset(file: string): string {
  const files = (window as Window & { __DAILY_FILES__?: Record<string, string> }).__DAILY_FILES__
  return files?.[file] ?? new URL('./drills/' + file, document.baseURI).href
}
