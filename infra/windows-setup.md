# Working on Vela from Windows

Everything a developer does day to day works on Windows: installing, `pnpm check`, the local API
and database, the app on the web and on an Android emulator, the Maestro flows, and starting phone
builds. Only the iPhone simulator needs a Mac; iPhone builds themselves run in Expo's cloud and are
started from GitHub (step 7), from any computer. CI runs `pnpm check` on Windows for every push, so
a change that breaks Windows is caught before it merges.

Commands below are for PowerShell in Windows Terminal. After setup, `pnpm check:setup` checks the
machine and says what to fix.

## 1. Before you clone

Do these once, in this order. Two of them change how Git writes files, so they must come before the
clone.

1. **Developer Mode** (Settings > System > For developers > Developer Mode: On). It lets Git create
   symbolic links without administrator rights. The repository links `.claude/skills/*` to
   `.agents/skills/*`; without links those become one-line text files and Claude Code finds none of
   Vela's skills.
2. **Tools:**

   ```powershell
   winget install --id Git.Git
   winget install --id Schniz.fnm
   ```

3. **Git settings** (open a new terminal first, so Git is on the path):

   ```powershell
   git config --global core.symlinks true
   git config --global core.longpaths true
   git config --global core.autocrlf false
   ```

   `core.longpaths` lifts Windows' 260-character path limit, which `node_modules` passes.
   The repository stores every text file with LF line endings (`.gitattributes`), and the format
   check fails on files a checkout turned into CRLF.

4. **Scripts in PowerShell.** pnpm installs a small PowerShell script that Windows blocks by
   default ("running scripts is disabled on this system"). Allow scripts you run yourself:

   ```powershell
   Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
   ```

5. **Speed (optional).** Windows Defender scans every file `pnpm install` writes. Cloning onto a
   [Dev Drive](https://learn.microsoft.com/windows/dev-drive/) makes installs and tests several
   times faster.

## 2. Node and pnpm

Node's version is in `.node-version` (24); pnpm's is pinned in `package.json` (`packageManager`).

```powershell
fnm env --use-on-cd --shell powershell | Out-String | Invoke-Expression
fnm install 24
fnm default 24
npm install --global pnpm@11.26.0
```

So fnm works in every new terminal, add its first line to your PowerShell profile
(`notepad $PROFILE`). With `--use-on-cd`, entering the repository switches to the Node it names.

## 3. Clone, install, check

```powershell
git clone https://github.com/taiusheev/vela.git
cd vela
pnpm install
pnpm check:setup
pnpm check
```

`pnpm check:setup` reads only versions, Git settings and whether files exist; it prints no secret
and changes nothing. A `FIX` line must be fixed; a `--` line is a tool needed only for some work.

If Windows asks whether Node may use the network (the first `pnpm check` starts local servers for
tests), allow it on **private** networks.

`pnpm check` runs Biome, TypeScript and every test, and must pass before any commit
(`architecture/03-code-design.md`, section 2).

## 4. The app

**The newest version's demo, one step.** Double-click `open-demo.cmd` in the repository folder, or
run:

```powershell
pnpm demo
```

It takes the newest `main` from GitHub into its own folder next to your checkout (`vela-demo`),
builds the app's example family for the browser and opens it at http://localhost:8082. Your own
branch and files are not touched. It needs no account, no secret and no private file, and talks to
no server. The first run takes a few minutes; later ones about one. For a phone-sized view press
F12, then Ctrl+Shift+M. Close the window (or Ctrl+C) to stop it. `pnpm demo -- --here` shows your
own checkout instead, uncommitted changes included.

**While changing the app** (reloads as you save), the example family on port 8082, the same demo
the Maestro flows walk:

```powershell
pnpm --filter @vela/app e2e:serve
```

**On an Android emulator.** Install Android Studio (`winget install --id Google.AndroidStudio`),
open **Device Manager** and start a phone with a recent Android. Set `ANDROID_HOME` once, then open
a new terminal:

```powershell
[Environment]::SetEnvironmentVariable("ANDROID_HOME", "$env:LOCALAPPDATA\Android\Sdk", "User")
```

```powershell
pnpm --filter @vela/app start
```

Press `a`: Expo installs Expo Go on the emulator and opens the app. A real Android phone works the
same way: install Expo Go from Google Play, join the same Wi-Fi, and scan the QR code.

**Against staging:** `pnpm --filter @vela/app start:staging`, then `a` or scan the code
(infra/README.md, section 9a, step 10). Push notifications need a build of the app, not Expo Go
(step 7).

## 5. The local API and database

Three terminals, as in infra/README.md, section 9a, step 7. The private files that step names
(`apps/app/.env.local`, `apps/worker/.env.local`, `apps/worker/.dev.vars`) are made the same way on
Windows; `apps/app/.env.example` shows the app's.

```powershell
pnpm --filter @vela/db dev-db
```

```powershell
pnpm --filter @vela/worker api:dev
```

```powershell
pnpm --filter @vela/app start
```

On the Android emulator, `localhost` is the emulator itself. Forward the API's port to it once per
emulator start, and the app's `http://localhost:8787` reaches this computer:

```powershell
adb reverse tcp:8787 tcp:8787
```

`adb` comes with Android Studio (`$env:ANDROID_HOME\platform-tools`, or
`winget install --id Google.PlatformTools`).

### Clerk: you don't need to join Vela's Clerk account

Sign-in uses Clerk. Most of the local setup needs nothing from Clerk's dashboard:

| What you run | What it needs from Clerk |
| --- | --- |
| `pnpm demo`, `e2e:serve` (example family) | nothing |
| the app signing in | the publishable key (`pk_test_…`). It is public and already in `apps/app/eas.json`; copy it into `apps/app/.env.local` |
| `api:dev` serving reads | the Frontend API URL. Put `CLERK_ISSUER=https://ideal-vulture-9262.clerk.accounts.dev` in `apps/worker/.env.local` (the same value is in `wrangler.jsonc`) |
| `api:dev` serving writes (asking, replying, onboarding) | a development secret key (`sk_test_…`) as `CLERK_SECRET_KEY` in `apps/worker/.env.local` |

Only the last row needs a secret. Don't ask for the shared one: staging uses the same Clerk
development instance, so its secret key can read and change every staging account. Make your own
free Clerk application instead (clerk.com, sign up, create an application with **Email address**
on) and put its three values in place of the shared ones: its `pk_test_…` in
`apps/app/.env.local`, its Frontend API URL as `CLERK_ISSUER` and its `sk_test_…` as
`CLERK_SECRET_KEY` in `apps/worker/.env.local`. `api:dev` accepts any `*.clerk.accounts.dev`
instance and refuses anything else, so it cannot reach staging or production. Its start-up line
says whether it serves writes. For `pnpm dev` (`wrangler dev`) put the same `CLERK_ISSUER` and
`CLERK_SECRET_KEY` in `apps/worker/.dev.vars`, which takes precedence over `wrangler.jsonc`.
Then follow infra/README.md, section 9a, steps 7 and 8 (seed a family, bot check on sign-up).

## 6. Tests that need extra tools

**Maestro app flows** (`apps/app/.maestro`). Maestro needs Java 21:

```powershell
winget install --id EclipseAdoptium.Temurin.21.JDK
```

Download `maestro.zip` from Maestro's GitHub releases (CI uses `cli-2.11.0`), unzip it, for example
to `$env:USERPROFILE\maestro`, and add its `bin` folder to your user `Path`. Then, with
`e2e:serve` running in another terminal:

```powershell
pnpm --filter @vela/app e2e:demo
```

**PostgreSQL contention drill** (`pnpm --filter @vela/services run test:postgres`) starts
PostgreSQL 18 in Docker: install Docker Desktop (`winget install --id Docker.DockerDesktop`) with
Linux containers. Without Docker it also takes `--pg-bin <PostgreSQL 18 bin folder>`. CI runs it on
every push, so it is optional locally.

**AI evaluations** (`packages/ai/evals/README.md`). The key goes only into the terminal you run them
in, never into a file or chat:

```powershell
$secret = Read-Host "OpenAI key" -AsSecureString
$env:OPENAI_API_KEY = [System.Net.NetworkCredential]::new("", $secret).Password
pnpm --filter @vela/ai eval:openai:quick
Remove-Item Env:OPENAI_API_KEY; Remove-Variable secret
```

## 7. Phone builds

Builds run on Expo's machines, started from GitHub: **Actions > app build > Run workflow**, then
pick the profile and platform (infra/README.md, section 9, step 11). Profile `staging` with
platform `android` makes an APK you install from the link Expo shows; it receives push
notifications. Nothing about this needs a Mac.

## What stays on the Mac

- The iPhone simulator and its scripts: `pnpm --filter @vela/app audit:ios` and the
  `native-demo` Maestro flow on iOS.
- The founder's double-click launchers in `infra/scripts/*.command`. They ask for private keys at
  hidden prompts and are the founder's, not a developer's. The scripts they start
  (`pnpm --filter @vela/worker setup`, for example) also run in Windows Terminal.

## How package scripts stay portable

`pnpm-workspace.yaml` sets `shellEmulator: true`, so every package script runs in pnpm's own shell
rather than PowerShell or cmd. Scripts may use `NAME=value command` and `&&`, and they behave the
same on every system. Keep anything more than that (loops, globs, `rm -rf`, pipes into `grep`) in a
Node script under `scripts/`, which also runs everywhere.
