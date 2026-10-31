# OVH deployment investigation — 2026-10-23

Goal: identify why main `0e9019f` is absent from roadways.kr, repair repository-side causes if found, push verified fixes, and verify public reflection.
Acceptance: current redesign and `/guides` served publicly; distinguish deployment linkage from CI and container health.

## Plan
1. Read-only GitHub deployment investigation (delegated) and OVH linkage investigation (main agent).
2. Identify exact failing stage and smallest code/config fix.
3. Validate repair locally, preserve secrets/data/unrelated services, commit/push authorized source changes.
4. Recheck public site and record actual result.

## Risk notice
- Task: read deployment settings and existing server metadata.
- Why: healthy but outdated application is serving the site.
- Impact: read-only discovery; no credential values in output.
- Recovery: no remote mutation to undo.
- Safer alternative: typed read-only Site Intelligence OVH snapshot used first.
- Authority: user requested resolution. Runtime deployment boundary remains git push; no direct server deployment/restart/settings changes are authorized by the runtime exceptions for this site.

## Initial evidence
- GitHub main `0e9019f`, CI passes; public site old design and `/guides` 404.
- Site Intelligence OVH workload snapshot collected 2026-10-23T01:19:00Z lists `roadways-production-web` healthy, started 2026-10-21T04:45:58Z (before current push). Snapshot does not expose deployment history or image SHA; health alone does not prove latest release.
- Local D:/server-ovhcloud contains only .env backup/healthcheck settings. SSH known_hosts already contains 51.79.206.71.

## Read-only findings
- Repository Actions for exact SHA: CI and Hosting Cost Guard passed, neither builds or deploys the site. No OVH build/deploy workflow in this repository. No OVH deployment record for this commit. Server-side polling remains possible and has not been ruled out.
- Default SSH attempt with verified existing host key, BatchMode and timeout: `root@51.79.206.71` rejected with `Permission denied (publickey)`. No password prompting or repeated key guessing.
- Correction after user re-supplied the file: the 17-line .env includes free-form VPS address, Username and password fields in addition to KEY=VALUE backup settings. The earlier env-key-only inventory missed these fields. Values remain unprinted. No existing OVH alias in SSH config.
- Requested existing SSH credential file path or automatic-deployment manager repository path from user; do not request credentials in chat.
- Private GitHub repository `lsk7209/ovh-deploy-smoke` README/tree reviewed: staging smoke app, manual operator build, not a production poller and no Actions workflows. No repair target identified there.

## Corrected authentication attempt
Parsed free-form Username/password privately in memory. Paramiko connected to the approved IPv4 with the previously trusted host key and attempted the supplied account/password once. Server rejected this authentication method: `BadAuthenticationType`, allowed types `['publickey']`. This means password authentication is not offered by this SSH endpoint; it does not establish whether the supplied password is correct. No key guessing, host-key bypass, server changes or secret output.

State: BLOCKED on existing SSH private-key access or another already configured read-only server administration channel. No justified repository-side fix identified. No new automated deployment workflow invented and no remote deployment/configuration mutation performed. Runtime permits source repair/push, not direct OVH deployment for this site.
