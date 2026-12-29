export type Result = 'built' | 'failed' | 'not attempted'

export function summaryHeader(ref: string | undefined): string {
  const lines = ['## Build E2B templates', '']
  if (ref) lines.push(`Ref: \`${ref}\``, '')
  lines.push('| Template | Image | Result |', '|---|---|---|')
  return lines.join('\n') + '\n'
}

export function summaryRow(name: string, image: string, result: Result): string {
  return `| \`${name}\` | \`${image}\` | ${result} |\n`
}
