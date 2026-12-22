import 'dotenv/config'
import { Sandbox } from 'e2b'
import {
  ELIXIR_VERSION,
  GCLOUD_VERSION,
  NODE_VERSION,
  POSTGRES_VERSION,
  TEMPLATE_NAME,
  TERRAFORM_VERSION,
} from './template'

const TEMPLATE = process.argv[2] ?? TEMPLATE_NAME
const CONTROL_PORT = 8080
const PSQL = "PGPASSWORD=postgres psql -h 127.0.0.1 -U postgres -tAc"

function check(name: string, ok: boolean, actual: unknown) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} -> ${JSON.stringify(actual)}`)
  if (!ok) throw new Error(`${name} failed: ${JSON.stringify(actual)}`)
}

async function getJson(url: string): Promise<any> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`)
  return res.json()
}

async function main() {
  console.log(`Smoking template ${TEMPLATE}`)
  const sandbox = await Sandbox.create(TEMPLATE)
  const run = async (cmd: string) => (await sandbox.commands.run(cmd)).stdout.trim()

  try {
    const base = `https://${sandbox.getHost(CONTROL_PORT)}`

    const health = await getJson(`${base}/healthz`)
    check('/healthz', health?.status === 'ok', health)
    const status = await getJson(`${base}/api/status`)
    check('/api/status', status?.state === 'uninitialised', status)

    const node = await run('node --version')
    check('node', node === `v${NODE_VERSION}`, node)
    const npm = await run('npm --version')
    check('npm', /^\d+\.\d+\.\d+/.test(npm), npm)

    const gcloud = await run('gcloud --version')
    check('gcloud', gcloud.includes(`Google Cloud SDK ${GCLOUD_VERSION}`), gcloud)

    const gcloudAuth = await run(
      'env -u AGENT_READONLY_KEY_B64 configure-gcloud-credentials --project x 2>&1; echo "exit=$?"',
    )
    check(
      'configure-gcloud-credentials',
      gcloudAuth.includes('AGENT_READONLY_KEY_B64 is not set') && gcloudAuth.endsWith('exit=1'),
      gcloudAuth,
    )

    const terraform = await run('terraform version')
    check('terraform', terraform.startsWith(`Terraform v${TERRAFORM_VERSION}`), terraform)

    const elixir = await run('elixir --version')
    check(
      'elixir',
      elixir.includes(`Elixir ${ELIXIR_VERSION}`) && elixir.includes('Erlang/OTP 28'),
      elixir,
    )
    const encoding = await run(`elixir -e 'IO.puts(:file.native_name_encoding())'`)
    check('native name encoding', encoding === 'utf8', encoding)
    const hex = await run('mix hex.info 2>&1 || true')
    check('hex', /^Hex:\s/m.test(hex), hex)
    const inotify = await run('command -v inotifywait || true')
    check('inotifywait', inotify.endsWith('/inotifywait'), inotify)
    const lsof = await run('command -v lsof || true')
    check('lsof', lsof.endsWith('/lsof'), lsof)

    const select = await run(`${PSQL} 'select 1'`)
    check('postgres select 1', select === '1', select)
    const pgVersion = await run(`${PSQL} 'SHOW server_version_num'`)
    check('postgres version', Number(pgVersion) >= Number(POSTGRES_VERSION) * 10000, pgVersion)

    const chromium = await run('~/.cache/ms-playwright/chromium-*/chrome-linux/chrome --version 2>&1 || true')
    check('playwright chromium', /^(Google )?Chrom(e|ium) \d+/.test(chromium), chromium)

    console.log('SMOKE OK')
  } finally {
    await sandbox.kill()
  }
}

main().catch((err) => {
  console.error('SMOKE FAILED:', err)
  process.exit(1)
})
