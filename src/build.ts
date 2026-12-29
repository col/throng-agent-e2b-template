import 'dotenv/config'
import { appendFileSync } from 'node:fs'
import { Template } from 'e2b'
import { createRedactingLogger } from './redacting-logger'
import { CHANNELS, IMAGE, RESOURCES, makeTemplate, resolveChannels } from './template'

type Result = 'built' | 'failed' | 'not attempted'

// Only names, image refs and results go to the public job summary.
function writeSummary(rows: { name: string; image: string; result: Result }[]) {
  const file = process.env.GITHUB_STEP_SUMMARY
  if (!file) return
  const lines = [
    '## Build E2B templates',
    '',
    '| Template | Image | Result |',
    '|---|---|---|',
    ...rows.map((r) => `| \`${r.name}\` | \`${r.image}\` | ${r.result} |`),
  ]
  if (process.env.GITHUB_REF_NAME) lines.push('', `Ref: \`${process.env.GITHUB_REF_NAME}\``)
  appendFileSync(file, lines.join('\n') + '\n')
}

async function main() {
  const channels = resolveChannels(process.argv[2])
  const rows = channels.map((c) => ({
    name: CHANNELS[c].name,
    image: `${IMAGE}:${CHANNELS[c].imageVersion}`,
    result: 'not attempted' as Result,
  }))
  let failure: unknown
  let failedLogger: ReturnType<typeof createRedactingLogger> | undefined

  for (const [i, channel] of channels.entries()) {
    const { name, imageVersion } = CHANNELS[channel]
    const logger = createRedactingLogger(name)
    console.log(`Building ${name} from ${rows[i].image} (${RESOURCES.cpuCount} vCPU / ${RESOURCES.memoryMB} MB)`)
    try {
      await Template.build(makeTemplate(imageVersion), name, {
        ...RESOURCES,
        onBuildLogs: logger.onBuildLogs,
      })
      rows[i].result = 'built'
      console.log(`Built ${name} from ${rows[i].image}`)
    } catch (err) {
      rows[i].result = 'failed'
      failure = err
      failedLogger = logger
      break
    }
  }

  writeSummary(rows)
  if (failure !== undefined) {
    const text = failure instanceof Error ? `${failure.name}: ${failure.message}` : String(failure)
    console.error('BUILD FAILED:', failedLogger!.redact(text))
    process.exit(1)
  }
}

main().catch((err) => {
  console.error('BUILD FAILED:', err instanceof Error ? err.message : String(err))
  process.exit(1)
})
