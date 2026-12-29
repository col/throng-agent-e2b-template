import 'dotenv/config'
import { appendFileSync } from 'node:fs'
import { Template } from 'e2b'
import { createRedactingLogger } from './redacting-logger'
import { summaryHeader, summaryRow } from './summary'
import { CHANNELS, IMAGE, RESOURCES, makeTemplate, resolveChannels, type Channel } from './template'

const loggers = {
  stable: createRedactingLogger(CHANNELS.stable.name),
  beta: createRedactingLogger(CHANNELS.beta.name),
}

function redactAll(text: string): string {
  return loggers.stable.redact(loggers.beta.redact(text))
}

function describe(err: unknown): string {
  return redactAll(err instanceof Error ? `${err.name}: ${err.message}` : String(err))
}

// Each row is appended as soon as its result is known, so an interrupted run still
// shows what finished. Only names, image refs and results go to the public summary.
function appendSummary(text: string) {
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text)
}

// Tells the workflow that the summary is complete, so its fallback stays silent.
function markSummarised() {
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'summarised=true\n')
}

async function main() {
  const channels = resolveChannels(process.argv[2])
  const image = (c: Channel) => `${IMAGE}:${CHANNELS[c].imageVersion}`
  appendSummary(summaryHeader(process.env.GITHUB_REF_NAME))

  let failed = false
  let failure: unknown
  for (const channel of channels) {
    const { name, imageVersion } = CHANNELS[channel]
    if (failed) {
      appendSummary(summaryRow(name, image(channel), 'not attempted'))
      continue
    }
    console.log(`Building ${name} from ${image(channel)} (${RESOURCES.cpuCount} vCPU / ${RESOURCES.memoryMB} MB)`)
    try {
      await Template.build(makeTemplate(imageVersion), name, {
        ...RESOURCES,
        onBuildLogs: loggers[channel].onBuildLogs,
      })
      appendSummary(summaryRow(name, image(channel), 'built'))
      console.log(`Built ${name} from ${image(channel)}`)
    } catch (err) {
      failed = true
      failure = err
      appendSummary(summaryRow(name, image(channel), 'failed'))
    }
  }

  markSummarised()
  if (failed) {
    console.error('BUILD FAILED:', describe(failure))
    process.exit(1)
  }
}

main().catch((err) => {
  console.error('BUILD FAILED:', describe(err))
  process.exit(1)
})
