# throng-agent E2B template

Defines and publishes `throng-agent`, the [E2B](https://e2b.dev) sandbox template
that Throng agents run in. It is public so you can also use it as a reference for
building your own E2B template.

## What's in the sandbox

| | |
|---|---|
| Base image | `ghcr.io/col/throng-agent:0.4.2` (control server warm on port 8080) |
| Node | 24.24.0 (via mise, first on `PATH`) |
| Erlang / Elixir | 28.5.0.10 / 1.20.5 (OTP 28), with Hex and rebar |
| Postgres | 18, running on `127.0.0.1:5432`, user/password `postgres`/`postgres` |
| Playwright | 1.66.0 Chromium and its system libraries |
| gcloud CLI | `google-cloud-cli` 595.0.0 from Google's apt repo |
| Terraform | 1.17.3 (via mise) |
| Resources | 4 vCPU / 4096 MB |

All versions live in [`src/template.ts`](src/template.ts).

## GCP credentials

`configure-gcloud-credentials` (from [`scripts/`](scripts/), on `PATH`) activates a
service account from a base64 key injected at runtime. Add it as a startup command on
any Throng project that provides `AGENT_READONLY_KEY_B64`:

```bash
configure-gcloud-credentials --project my-gcp-project   # or set GCLOUD_PROJECT
```

It writes the key to `~/.config/gcloud/application_default_credentials.json` (mode
600), so Terraform and Google client libraries pick it up as application default
credentials too. It exits 1 without touching anything if `AGENT_READONLY_KEY_B64` is
unset.

## Setup

```bash
cp .env.template .env   # then fill in E2B_API_KEY
npm install
```

## Commands

```bash
npm run typecheck
npm test                # unit tests for the redacting logger
npm run build           # builds and publishes throng-agent
npm run smoke           # boots a sandbox and checks the toolchain
npm run smoke -- <name> # smoke a different template name
```

The smoke test checks Node, gcloud, Terraform and Elixir against the pins in
`src/template.ts`, plus Postgres 18 or newer, Hex, Playwright's Chromium and the
control server's health.

## Building your own

1. Fork this repo.
2. Change `TEMPLATE_NAME` and the pins in `src/template.ts`, and edit the build
   steps in `makeTemplate()` to suit.
3. Add your `E2B_API_KEY` as a repository secret (Settings > Secrets and variables >
   Actions), or put it in `.env` to build locally.
4. Run `npm run build`, or push a tag to build in CI.

## Releasing

1. Bump `IMAGE_VERSION` (or any toolchain version) in `src/template.ts` and commit.
2. Push a tag. [CI](.github/workflows/build-templates.yml) typechecks, runs the
   tests, then rebuilds and publishes `throng-agent`. It can also be run by hand
   from the Actions tab.
3. Run `npm run smoke` locally to verify.

CI needs the `E2B_API_KEY` repository secret.

## Keeping your E2B account private

Actions logs on a public repo are public. The E2B SDK's default build logger prints
the template ID and build ID, and error messages can include the namespace-qualified
template name (`<team>/<template>`). So:

- `npm run build` uses a redacting logger ([`src/redacting-logger.ts`](src/redacting-logger.ts))
  that drops the ID line and replaces any later occurrence of those IDs, and any
  `<team>/<template>` namespace, with `***`. Errors are redacted the same way.
- The CI job summary only reports the template name, image, ref and a built/failed
  result.
- The smoke test prints sandbox hosts, so it runs locally only and never from CI.
- The workflow only runs on tag pushes and manual dispatch, never on pull requests,
  so forks cannot reach the secret. Add a tag ruleset (Settings > Rules) so only
  maintainers can create tags.
