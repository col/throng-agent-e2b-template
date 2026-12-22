import type { LogEntry } from 'e2b'

const ID_LINE = /^Template created with ID: (\S+), Build ID: (\S+)$/

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function createRedactingLogger(templateName: string, write: (line: string) => void = console.log) {
  const ids: string[] = []
  const namespace = new RegExp(`[\\w.-]+/${escapeRegExp(templateName)}\\b`, 'g')

  function redact(text: string): string {
    let out = text
    for (const id of ids) out = out.split(id).join('***')
    return out.replace(namespace, `***/${templateName}`)
  }

  function onBuildLogs(entry: LogEntry): void {
    const match = ID_LINE.exec(entry.message)
    if (match) {
      ids.push(match[1], match[2])
      return
    }
    write(redact(entry.toString()))
  }

  return { onBuildLogs, redact }
}
