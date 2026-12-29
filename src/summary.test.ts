import assert from 'node:assert/strict'
import { test } from 'node:test'
import { summaryHeader, summaryRow } from './summary'

test('summary rows carry only name, image and result', () => {
  assert.equal(
    summaryRow('throng-agent-beta', 'ghcr.io/col/throng-agent:0.5.0-beta.1', 'failed'),
    '| `throng-agent-beta` | `ghcr.io/col/throng-agent:0.5.0-beta.1` | failed |\n',
  )
})

test('summary header opens the table, with the ref when known', () => {
  assert.match(summaryHeader('v0.1.0'), /Ref: `v0\.1\.0`[\s\S]*\| Template \| Image \| Result \|\n\|---\|---\|---\|\n$/)
  assert.doesNotMatch(summaryHeader(undefined), /Ref:/)
})
