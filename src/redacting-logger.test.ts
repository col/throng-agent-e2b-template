import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LogEntry } from 'e2b'
import { createRedactingLogger } from './redacting-logger'

const ID_LINE = 'Template created with ID: tmpl_abc123, Build ID: bld-456'

function setup() {
  const lines: string[] = []
  const logger = createRedactingLogger('throng-agent', (line) => lines.push(line))
  const feed = (msg: string) => logger.onBuildLogs(new LogEntry(new Date(), 'info', msg))
  return { lines, logger, feed }
}

test('drops the template created line', () => {
  const { lines, feed } = setup()
  feed(ID_LINE)
  assert.deepEqual(lines, [])
})

test('redacts remembered ids from later lines', () => {
  const { lines, feed } = setup()
  feed(ID_LINE)
  feed('Build bld-456 of tmpl_abc123 (tmpl_abc123) failed')
  assert.equal(lines.length, 1)
  assert.ok(!lines[0].includes('bld-456'))
  assert.ok(!lines[0].includes('tmpl_abc123'))
  assert.ok(lines[0].includes('***'))
})

test('redact() scrubs ids from error text', () => {
  const { logger, feed } = setup()
  feed(ID_LINE)
  const out = logger.redact('BuildError: bld-456 failed; bld-456 tmpl_abc123')
  assert.ok(!out.includes('bld-456'))
  assert.ok(!out.includes('tmpl_abc123'))
})

test('redacts team namespace even before ids are known', () => {
  const { lines, logger, feed } = setup()
  const out = logger.redact('Template acme-team/throng-agent not found')
  assert.ok(out.includes('***/throng-agent'))
  assert.ok(!out.includes('acme-team'))

  feed('Resolving acme-team/throng-agent')
  assert.equal(lines.length, 1)
  assert.ok(lines[0].includes('***/throng-agent'))
  assert.ok(!lines[0].includes('acme-team'))
})

test('passes ordinary lines through', () => {
  const { lines, logger } = setup()
  const entry = new LogEntry(new Date(), 'info', 'Step 3/20: RUN apt-get update')
  logger.onBuildLogs(entry)
  assert.deepEqual(lines, [entry.toString()])
})

test('drops a reworded template created line and redacts its ids', () => {
  const { lines, feed } = setup()
  feed('Template created with ID: tmpl_x1, Build ID: bld_y2, Tags: latest')
  assert.equal(lines.length, 0)
  feed('Build bld_y2 of tmpl_x1 finished')
  assert.equal(lines.length, 1)
  assert.ok(!lines[0].includes('tmpl_x1'))
  assert.ok(!lines[0].includes('bld_y2'))
})
