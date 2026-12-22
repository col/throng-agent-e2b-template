import type { LogEntry } from 'e2b'

const CREATED_PREFIX = 'Template created'
const ID_VALUE = /\bID: ([^,\s]+)/g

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
    if (entry.message.startsWith(CREATED_PREFIX)) {
      for (const match of entry.message.matchAll(ID_VALUE)) ids.push(match[1])
      return
    }
    write(redact(entry.toString()))
  }

  return { onBuildLogs, redact }
}
