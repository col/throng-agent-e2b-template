import 'dotenv/config'
import { Template } from 'e2b'
import { createRedactingLogger } from './redacting-logger'
import { IMAGE, IMAGE_VERSION, RESOURCES, TEMPLATE_NAME, makeTemplate } from './template'

const logger = createRedactingLogger(TEMPLATE_NAME)

async function main() {
  console.log(
    `Building ${TEMPLATE_NAME} from ${IMAGE}:${IMAGE_VERSION} (${RESOURCES.cpuCount} vCPU / ${RESOURCES.memoryMB} MB)`,
  )
  await Template.build(makeTemplate(), TEMPLATE_NAME, {
    ...RESOURCES,
    onBuildLogs: logger.onBuildLogs,
  })
  console.log(`Built ${TEMPLATE_NAME} from ${IMAGE}:${IMAGE_VERSION}`)
}

main().catch((err) => {
  console.error('BUILD FAILED:', logger.redact(err instanceof Error ? `${err.name}: ${err.message}` : String(err)))
  process.exit(1)
})
