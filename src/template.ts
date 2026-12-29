import path from 'node:path'
import { Template, type TemplateClass } from 'e2b'

export const TEMPLATE_NAME = 'throng-agent'
export const IMAGE = 'ghcr.io/col/throng-agent'
export const IMAGE_VERSION = '0.4.2'
export const BETA_TEMPLATE_NAME = 'throng-agent-beta'
export const BETA_IMAGE_VERSION = '0.5.0-beta.1'
export const CHANNELS = {
  stable: { name: TEMPLATE_NAME, imageVersion: IMAGE_VERSION },
  beta: { name: BETA_TEMPLATE_NAME, imageVersion: BETA_IMAGE_VERSION },
} as const
export type Channel = keyof typeof CHANNELS

export function resolveChannels(arg: string | undefined): Channel[] {
  if (arg === undefined) return ['stable', 'beta']
  if (arg === 'stable' || arg === 'beta') return [arg]
  throw new Error(`Unknown channel '${arg}'. Expected 'stable' or 'beta', or no argument to build both.`)
}
export const RESOURCES = { cpuCount: 4, memoryMB: 4096 }

export const NODE_VERSION = '24.24.0'
export const ERLANG_VERSION = '28.5.0.10'
export const ELIXIR_VERSION = '1.20.5'
export const POSTGRES_VERSION = '18'
export const PLAYWRIGHT_VERSION = '1.66.0'
export const GCLOUD_VERSION = '595.0.0'
export const TERRAFORM_VERSION = '1.17.3'
export const MISE_VERSION = 'v2026.12.6'

const MISE = '/home/user/.local/bin/mise'
const MISE_SHIMS = '/home/user/.local/share/mise/shims'
const BASE_NODE = '/usr/local/bin/node'
const PGDG_KEY = '/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc'
const GCLOUD_KEY = '/usr/share/keyrings/cloud.google.asc'

export function makeTemplate(imageVersion: string = IMAGE_VERSION): TemplateClass {
  // Copy sources resolve against this; the SDK's default is this file's directory.
  return Template({ fileContextPath: path.join(__dirname, '..') })
    .fromImage(`${IMAGE}:${imageVersion}`)
    .runCmd(
      'sudo apt-get update && sudo apt-get install -y --no-install-recommends ' +
        'build-essential autoconf m4 libncurses-dev libssl-dev automake libxml2-utils ' +
        'python3 pkg-config curl ca-certificates inotify-tools lsof',
    )
    .runCmd(
      `sudo install -d $(dirname ${PGDG_KEY}) && ` +
        `sudo curl -fsSL -o ${PGDG_KEY} https://www.postgresql.org/media/keys/ACCC4CF8.asc && ` +
        '. /etc/os-release && ' +
        `echo "deb [signed-by=${PGDG_KEY}] https://apt.postgresql.org/pub/repos/apt \${VERSION_CODENAME}-pgdg main" | ` +
        'sudo tee /etc/apt/sources.list.d/pgdg.list && ' +
        'sudo apt-get update && ' +
        `sudo apt-get install -y --no-install-recommends postgresql-${POSTGRES_VERSION}`,
    )
    .runCmd(
      `sudo curl -fsSL -o ${GCLOUD_KEY} https://packages.cloud.google.com/apt/doc/apt-key.gpg && ` +
        `echo "deb [signed-by=${GCLOUD_KEY}] https://packages.cloud.google.com/apt cloud-sdk main" | ` +
        'sudo tee /etc/apt/sources.list.d/google-cloud-sdk.list && ' +
        'sudo apt-get update && ' +
        `sudo apt-get install -y --no-install-recommends google-cloud-cli=${GCLOUD_VERSION}-0`,
    )
    // Debian enables ssl but --no-install-recommends skips the snakeoil cert, so Postgres won't start.
    .runCmd(`echo 'ssl = off' | sudo tee -a /etc/postgresql/*/main/postgresql.conf`)
    .runCmd(
      'sudo service postgresql start && ' +
        `sudo -u postgres psql -c "ALTER USER postgres PASSWORD 'postgres';" && ` +
        'sudo service postgresql stop',
    )
    .runCmd(`sudo npx --yes playwright@${PLAYWRIGHT_VERSION} install-deps chromium`)
    .runCmd(`npx --yes playwright@${PLAYWRIGHT_VERSION} install chromium`)
    .runCmd(`curl -fsSL https://mise.run | MISE_VERSION=${MISE_VERSION} sh`)
    .runCmd(`echo 'eval "$(${MISE} activate bash)"' >> ~/.bashrc`)
    .runCmd(`${MISE} use -g node@${NODE_VERSION} erlang@${ERLANG_VERSION} elixir@${ELIXIR_VERSION}-otp-28 terraform@${TERRAFORM_VERSION}`)
    .runCmd(`${MISE_SHIMS}/mix local.hex --force && ${MISE_SHIMS}/mix local.rebar --force`)
    // Prepend so mise's Node 24 wins over the base image's Node 20.
    .runCmd(
      `echo 'export PATH="${MISE_SHIMS}:$PATH"' | sudo tee /etc/profile.d/mise-shims.sh && ` +
        'sudo chmod 644 /etc/profile.d/mise-shims.sh',
    )
    .runCmd(
      `echo 'export LANG="\${LANG:-C.UTF-8}"' | sudo tee /etc/profile.d/utf8-locale.sh && ` +
        'sudo chmod 644 /etc/profile.d/utf8-locale.sh',
    )
    .copy('scripts/configure-gcloud-credentials', '/usr/local/bin/', { mode: 0o755, user: 'root' })
    .setEnvs({
      CONTROL_PORT: '8080',
      WORKSPACE_DIR: '/home/user/workspace',
      ADVERTISE_PROTOCOL: 'https',
    })
    .setStartCmd(
      // Absolute path keeps the control server on the Node it was built against.
      `sudo service postgresql start && ${BASE_NODE} /app/throng-agent/dist/index.js`,
      // `service postgresql start` exits 0 even if Postgres dies, so gate on pg_isready too.
      'ss -tuln | grep -q :8080 && pg_isready -h 127.0.0.1 -p 5432 -q',
    )
}
