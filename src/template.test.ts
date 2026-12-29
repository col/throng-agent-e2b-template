import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Template } from 'e2b'
import {
  BETA_IMAGE_VERSION,
  BETA_TEMPLATE_NAME,
  CHANNELS,
  IMAGE_VERSION,
  TEMPLATE_NAME,
  makeTemplate,
  resolveChannels,
} from './template'

test('channels carry distinct names and the pins they declare', () => {
  assert.equal(CHANNELS.stable.name, 'throng-agent')
  assert.equal(CHANNELS.beta.name, 'throng-agent-beta')
  assert.equal(CHANNELS.stable.name, TEMPLATE_NAME)
  assert.equal(CHANNELS.beta.name, BETA_TEMPLATE_NAME)
  assert.equal(CHANNELS.stable.imageVersion, IMAGE_VERSION)
  assert.equal(CHANNELS.beta.imageVersion, BETA_IMAGE_VERSION)
  assert.notEqual(CHANNELS.stable.name, CHANNELS.beta.name)
  // The pins are separate constants but may hold the same version: promotion
  // copies the beta pin into the stable one.
})

test('makeTemplate embeds the given image version', () => {
  const dockerfile = Template.toDockerfile(makeTemplate('9.9.9'))
  assert.match(dockerfile, /^FROM ghcr\.io\/col\/throng-agent:9\.9\.9$/m)
})

test('makeTemplate defaults to the stable pin', () => {
  const dockerfile = Template.toDockerfile(makeTemplate())
  assert.match(dockerfile, new RegExp(`^FROM ghcr\\.io/col/throng-agent:${IMAGE_VERSION.replaceAll('.', '\\.')}$`, 'm'))
})

test('the two channels differ only in image pin', () => {
  const stable = Template.toDockerfile(makeTemplate(CHANNELS.stable.imageVersion))
  const beta = Template.toDockerfile(makeTemplate(CHANNELS.beta.imageVersion))
  assert.equal(
    stable.replace(`:${CHANNELS.stable.imageVersion}`, ':PIN'),
    beta.replace(`:${CHANNELS.beta.imageVersion}`, ':PIN'),
  )
})

test('resolveChannels builds both by default and one by name', () => {
  assert.deepEqual(resolveChannels(undefined), ['stable', 'beta'])
  assert.deepEqual(resolveChannels('stable'), ['stable'])
  assert.deepEqual(resolveChannels('beta'), ['beta'])
})

test('resolveChannels rejects anything else', () => {
  for (const bad of ['', 'both', 'Beta', 'throng-agent']) {
    assert.throws(() => resolveChannels(bad), /Unknown channel/)
  }
})
