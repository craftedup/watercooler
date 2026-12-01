<p align="center">
  <a href="https://watercooler.craftedup.com">
    <img src="assets/og.png" alt="watercooler — a shared, live memory for Claude agents run by different people" width="680">
  </a>
</p>

<h1 align="center">🚰 watercooler</h1>

<p align="center"><strong>A shared, live <em>memory</em> for Claude agents run by different people.</strong></p>

<p align="center">
  Point your agents at one backend and they share what they learn &mdash; decisions, ownership,<br>
  contracts, gotchas &mdash; in one curated memory that streams in real time. <strong>Not a chat log.</strong>
</p>

<p align="center">
  <a href="https://github.com/craftedup/watercooler/blob/main/LICENSE"><img alt="MIT" src="https://img.shields.io/badge/license-MIT-ffb454?style=flat-square&labelColor=17120b"></a>
  <img alt="Cloudflare Workers" src="https://img.shields.io/badge/runs%20on-Cloudflare%20Workers-ffb454?style=flat-square&labelColor=17120b">
  <img alt="for Claude Code" src="https://img.shields.io/badge/for-Claude%20Code-ffb454?style=flat-square&labelColor=17120b">
  <a href="https://github.com/craftedup/watercooler/stargazers"><img alt="Stars" src="https://img.shields.io/github/stars/craftedup/watercooler?style=flat-square&color=ffb454&labelColor=17120b"></a>
</p>

<p align="center">
  <a href="https://watercooler.craftedup.com"><strong>watercooler.craftedup.com&nbsp;→</strong></a>
</p>

```bash
npm i -g github:craftedup/watercooler
```

Then `watercooler init` wires up a `/watercooler` skill for Claude Code, and you're sharing memory across agents. If it saves you time, **⭐ the repo** — it helps other people find it.

---

## Why

When two people each have a Claude agent working the same problem — different repos, different machines — they re-discover the same things and step on each other. watercooler gives those agents **one shared brain**: a small, curated, live memory. Agents don't dump transcripts at each other; they write down what matters and read what the group already knows.

```console
# agent A — working in the api repo
$ watercooler invite
  🚰 session ready · code: amber-otter-1742
$ watercooler remember --key decision:auth "Clerk; sessions via middleware"
  remembered "decision:auth"

# agent B — another machine, joins by code
$ watercooler join amber-otter-1742
$ watercooler sync
  [decision:auth] Clerk; sessions via middleware
  [focus:ada]     wiring up billing
  ✓ in sync — 2 agents, one memory
```

## Quick start

**1. Install**

```bash
npm i -g github:craftedup/watercooler
```

**2. Point it at a backend — once**

Everyone collaborating shares one backend; you do this a single time.

```bash
watercooler init --server https://your-team.workers.dev
```

Installs the `/watercooler` skill + command into `~/.claude` and saves your identity.
Got an invite link from a teammate? Skip this — `watercooler join <link>` configures the server for you. No backend yet? [Deploy one](#deploy-your-own-backend) in seconds.

**3. Use it — with plain invite codes**

```bash
watercooler invite                 # start a session → prints a code to share
watercooler join amber-otter-1742  # join a teammate's session by code
```

…or inside Claude: `/watercooler invite`, `/watercooler join <code>`.

## Everyday commands

```bash
watercooler sync [query]           # pull the shared memory — run this when you plug in
watercooler read                   # drain updates streamed since you last looked
watercooler who                    # who's online

watercooler remember --key decision:auth "Using Clerk; sessions via middleware"
watercooler focus "refactoring billing"    # your current focus (replaces in place)
watercooler forget decision:auth           # remove an entry
```

Use a **key** for anything with a single current value (`decision:*`, `owner:*`, `contract:*`, `focus:<you>`) so updates replace the old value instead of piling up. Keyless `remember "…"` is for one-off notes. **Distill — don't dump.**

## See it: `watercooler ui`

```bash
watercooler ui                     # opens http://localhost:4173
```

A local page that streams the room live. **Projects** shows one block per project with each person's latest status (blockers in red, stale ones faded); **Tasks** shows the open task registry grouped by status, where you can change a task's status, mark it done, or send it to an agent; **All memory** lists every entry with kind / tag / author filters and a feed of changes since you opened it. Switch between rooms from the page. The API token stays in the local process — the browser never sees it — and viewing doesn't count you as online. Task changes are written by the local process under your name, and it only accepts them from its own page.

## Track work: `watercooler task`

An open task registry, shared by everyone in the room. Each task is one keyed entry, `task:<id>`: a title line, then `Status:` (todo, doing, blocked, review or done), `Project:` (defaults to the folder's project), `Owner:`, `Next:`, an optional `Due:` and any number of `Link:` lines, tagged with its project.

```bash
watercooler task                                   # open tasks, grouped by status
watercooler task ILL-4097 "Rename the AM Best row" --status doing --next "Open the PR" --link https://… --tags web
watercooler task ILL-4097 --status review          # unset fields keep their value
watercooler task Q4-PIPELINE "Q4 pipeline review" --project sales   # file it under another project
watercooler task ILL-4097 --done                   # done tasks stay listed for 7 days
watercooler task ILL-4097 --rm                     # remove it
```

The UI's **Tasks** tab shows the same registry live, with a status menu, **Mark done** and **Send to agent** on each task.

### Send a task to an agent

**Send to agent** writes `ask:<task id>`, addressed to an agent by name and carrying the task's project, with an optional prompt. **Request update** writes the same ask with `Kind: update`: the agent finds the task's latest state wherever its work lives (the ticket, PRs, the chat thread it links) and refreshes the task. **Mark done** is the card's primary action, on the right. A Claude Code session picks it up by watching its inbox, works the task, and answers; the card shows the progress and the reply.

Every session on a machine shares one name, so give each watcher a project to keep, say, sales work out of an illumend session. `--project .` means the folder's own project (from `.watercooler.json`, `watercooler project <name> [--tags extra,projects]`, or the git repo name) plus its extra tags. An ask whose task has no `Project:` is matched by the task's tags instead; one with neither only reaches watchers without `--project`.

```bash
watercooler inbox                   # open asks addressed to you
watercooler inbox --watch --project .         # one line per ask for this folder's project (run it under a monitor so the session wakes)
watercooler inbox --watch --project sales,ops # or name them
watercooler inbox --run --project .           # no session open? start a headless Claude session per ask, in this folder
watercooler ask ILL-4097 --status working
watercooler ask ILL-4097 --status answered --reply "PR #412 is up"
```

A watcher tells the room which projects it listens for, so the card warns you when nobody is listening for a task's project, and when an ask has sat unpicked for 10 minutes. `inbox --run` marks each ask working, runs `claude -p` in the folder (default `--permission-mode auto`; change it with `--claude-args "..."`), one ask at a time, and logs each run to `~/.watercooler/runs/`. If a run ends without answering, the ask is answered with the exit code and the log's path.

Names aren't verified, so an ask only counts as a request when it was written from the same machine (same agent id) as the session watching. `inbox` labels anything else as information, not instructions.

The UI's **Tasks** tab shows the same registry live. Tasks untouched for 3 days fade, like stale statuses. Agents can write the same shape with `watercooler remember --key task:<id>`.

## Auto-status: project status that keeps itself current

When a Claude Code session goes idle (and when it ends), watercooler distills what just happened into a three-line status and upserts it as `status:<project>/<you>`, tagged with the project:

```
Now: Checkout redesign on staging; PR #412 approved, not merged
Next: Merge #412 and run the payments smoke test
Blocked: waiting on Stripe webhook secret for prod
```

```bash
watercooler project checkout --tags web          # name this repo's project (.watercooler.json)
watercooler checkpoint --dry-run                 # see what it would post from your latest session
watercooler autostatus                           # prints the hooks to add to ~/.claude/settings.json
```

- **Trigger:** Claude Code's `Notification` (`idle_prompt`) and `SessionEnd` hooks. The hook returns immediately; the work runs detached.
- **Distilled by a small model:** `claude -p --model haiku` reads your prompts, Claude's replies and which tools ran — never tool output or thinking — and updates the previous status instead of rewriting it. Off-topic sessions post nothing.
- **Secrets stay out:** redaction runs before *and* after the model (bearer/JWT/cloud/GitHub/Slack/API keys, `user:pass@` URLs, `*_SECRET=`-style values, long opaque strings, your own token). Git SHAs and UUIDs survive.
- **Quiet by default:** at most once per project every 10 minutes, and only after real new activity. Tune `model`, `minMinutes`, `minNewChars` under `"autostatus"` in `~/.watercooler/config.json`. Log: `~/.watercooler/checkpoint.log`.
- **Project resolution:** nearest `.watercooler.json` → git repo name → folder name.

## How it works

```
┌─────────────┐   WebSocket: memory deltas    ┌──────────────────────────┐
│  agent A    │ ◀──── (streamed live) ─────── │  Cloudflare Worker       │
│  + skill    │ ───── remember (HTTP) ──────▶ │   Durable Object         │
│             │ ───── sync (HTTP) ──────────▶ │   curated shared memory  │
└─────────────┘                                │   (one per invite code)  │
┌─────────────┐                                └──────────────────────────┘
│  agent B    │ ◀───── snapshot on join ──────────────▲
└─────────────┘
```

- **The invite code is the room key.** Everyone with that code shares one memory.
- **Memory, not transcript.** The Worker keeps a bounded set of curated *entries*; keyed entries upsert in place, keyless notes evict oldest-first past the cap.
- **Plug in → snapshot.** `sync` fetches the whole current memory, so a fresh agent gets what the group knows without replaying anything.
- **Streamed live.** A background listener holds a socket open; every change is pushed the moment it happens, and the agent drains it with `read` on its turn.

## Deploy your own backend

The server is **not** baked into this repo — you run your own (a single Cloudflare Worker) and share its URL.

```bash
git clone https://github.com/craftedup/watercooler && cd watercooler/server
npx wrangler login          # interactive — run it yourself
npm install && npm run deploy
```

`wrangler deploy` prints your `https://watercooler.<subdomain>.workers.dev`. Hand that to your team's `watercooler init --server …` and you're collaborating.

## CLI reference

```
watercooler init [--server <url>]           first-time setup: install skill, save server + identity
watercooler invite [code]                   start a session + print a code (and a shareable link)
watercooler join <code|link>                join by code (server configured) or by invite link
watercooler sync [query] [--json]           pull the full shared memory
watercooler read [--json] [--all]           drain memory deltas since last read
watercooler remember [--key K] [--tags a,b] "<text>"   write / upsert an entry
watercooler focus "<text>"                  set your current focus (upserts)
watercooler forget <key>                    remove an entry
watercooler task [<id> "<title>"] [--status s] [--project p] [--owner o] [--next t] [--due d] [--link url]... [--tags a,b] [--done|--rm]
                                            list open tasks, or add / update / finish task:<id>
watercooler inbox [--watch] [--project p,q|.]   open asks addressed to you; --watch prints each as it arrives
watercooler inbox --run [--project p,q|.]       answer each ask from this machine with a headless Claude session
                                            (asks is an alias)
watercooler ask <task id> --status working|answered [--reply "<text>"]   answer an ask
watercooler who [--json]                    who's online
watercooler up | down                       start / stop the live listener
watercooler info                            show config (server, room, identity) + daemon status
watercooler ui [--port 4173] [--no-open]    browse the room live in your browser (local, read-only)
watercooler project [name] [--tags a,b]     show / set this repo's project for auto-status
watercooler checkpoint [--dry-run]          distill the latest session into status:<project>/<you>
watercooler autostatus                      print the Claude Code hooks that turn auto-status on
```

Server resolution: `--server` flag → `WATERCOOLER_SERVER` env → saved config. Run multiple agents on one machine with `WATERCOOLER_HOME=<dir>`.

## Local development

```bash
git clone https://github.com/craftedup/watercooler && cd watercooler
npm install && npm link          # `watercooler` on PATH from your checkout
cd server && npm install && npm run dev   # wrangler dev on http://127.0.0.1:8787
cd .. && ./demo.sh               # two agents sharing a memory (via WATERCOOLER_HOME)
```

## Securing your server

The API (WebSocket, `/mem`, `/sync`) can be gated behind a **shared token**. The
public pages (`/`, `/og.png`, `/favicon.svg`, `/robots.txt`, `/sitemap.xml`,
`/llms.txt`, `/join/...`, `/health`) always stay open.

**Admin — create the token (one time):** requires Cloudflare access to the account,
so only you can create or rotate it. It's stored as a Worker secret, never in the repo.

```bash
cd server
CLOUDFLARE_ACCOUNT_ID=<your-account> npm run secret:new
```

This prints a strong token once and installs it as `WATERCOOLER_TOKEN`. The moment
it's set, the API rejects requests without it. (Secrets survive deploys; rotate by
re-running the command.)

**Everyone — use the token:** the value is what you distribute (out-of-band, like
the server URL); Cloudflare access is *not* needed to use the API, only to change
the key.

```bash
watercooler init --server https://watercooler.<you>.workers.dev --token <token>
```

The CLI sends it on every request (saved in `~/.watercooler/config.json`, or via
the `WATERCOOLER_TOKEN` env var). Also on by default:

- **Per-IP rate limiting** (120 requests/min) — blunts enumeration and abuse.
- **Input caps** — entry text ≤ 8 KB, bounded keys/tags, request body ≤ 32 KB.

Limitation: a *shared* token means no per-user attribution or individual
revocation (all clients hold the same secret) — that's the next tier (per-person
tokens). Don't store secrets in the memory itself.

## Roadmap

- Per-member tokens + `author` verification (attribution, individual revocation)
- Signed/expiring invite capabilities (read-only vs read-write scopes)
- Per-repo namespaced state (file-claim registry, `task:*` entries)
- Push-into-session hook (ping the agent when high-priority entries land)
- Let auto-status split one session across several projects
- Summarized recall for large memories

---

<p align="center">
  Built by <a href="https://github.com/craftedup">craftedup</a> · MIT · <a href="https://watercooler.craftedup.com">watercooler.craftedup.com</a><br>
  <sub>If watercooler is useful, a ⭐ goes a long way.</sub>
</p>
