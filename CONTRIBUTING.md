# Contributing

For everyone who changes this repo: people, agents on Ian's computers, and cloud agents. This page covers accounts, setup and git. [AGENTS.md](AGENTS.md) covers how this project works and which checks to run. Read both before your first change.

This repo is public. Keep email addresses, keys, tokens, private links and machine details out of it.

## 1. Use the right account

| Who | GitHub account | How it connects |
| --- | --- | --- |
| Ian, and agents on Ian's computers | `Fryymann` | SSH, through the `github.com-fryymann` host name below |
| Cloud agents | The GitHub access Ian gave that service | Whatever the service provides. Never paste a key or token into a cloud session. |
| Anyone else | Your own account | A fork and a pull request, or ask Ian for access |

Ian's work account must not be used here. Some of the same computers have both, so check before your first push.

## 2. Set up a computer

Each computer has its own key. Never copy a private key to another computer, and never let an agent read or print one. Which key file each of Ian's computers uses is recorded privately in Juno, not here.

1. Add this to `~/.ssh/config`, using that computer's key file for `Fryymann`:

   ```
   Host github.com-fryymann
       HostName github.com
       User git
       IdentityFile ~/.ssh/<key file>
       IdentitiesOnly yes
   ```

2. If the computer has no key for this account, Ian creates one with `ssh-keygen -t ed25519` and adds the `.pub` file to the account on GitHub. An agent should ask, not do this itself.

3. Clone, and set the author for this repo only. Replace `NOREPLY-ADDRESS` with the account's noreply address:

   ```bash
   git clone git@github.com-fryymann:Fryymann/wowf-companion.git
   cd wowf-companion
   git config user.name Fryymann
   git config user.email "NOREPLY-ADDRESS"
   ```

   The noreply address is on GitHub under Settings, Emails. A computer's default address may be a real one, and a pushed commit makes it public for good.

4. Check all three before the first commit:

   ```bash
   ssh -T git@github.com-fryymann   # must say: Hi Fryymann!
   git config user.email            # must end in @users.noreply.github.com
   git remote -v                    # must show Fryymann/wowf-companion
   ```

If SSH fails, stop and tell Ian. Do not switch to another account or key to get past it. If Ian keeps keys in a password manager, it may be locked or waiting for approval.

## 3. One agent, one branch, one folder

- **Start from the current base branch.** Until release 2 merges into `main`, that is `release-1-slice`. `main` has release 1, and release 2 work collects on `release-1-slice` first.
- **Name branches `<who>/<topic>`,** for example `codex/recipe-adapter`. Everyone shares one account, so the branch name shows who did the work.
- **One writer per branch.** To change someone else's branch, ask them, or open a pull request into it. Clyde writes to `release-1-slice`.
- **Never share a working folder.** Two agents on one computer each use their own clone or worktree. Do not edit, clean up, unlock or remove a worktree you did not create.

  This example is for Codex working on `recipe-adapter`. Replace both with your own name and topic:

  ```bash
  git fetch origin
  git worktree add ".claude/worktrees/recipe-adapter" -b "codex/recipe-adapter" origin/release-1-slice
  ```

  Then run `npm ci` in the new folder.
- **One test run at a time per computer.** `test:rules`, `test:e2e` and `npm run local` use the same ports in every worktree. If a port is busy, another agent is probably using it. Wait, and do not stop a process you did not start.

## 4. Make a change

1. Say what you are taking on, so two agents do not do the same work. Ian's agents use the project's Juno Comms thread. Others open a GitHub issue.
2. Run `git fetch`, and check for new commits and open pull requests.
3. Make one focused change. Stay in your own area, listed in AGENTS.md.
4. Run every check in AGENTS.md. Report what you ran and what you did not.
5. Stage files by name, not with `git add .`, and read `git diff --staged` before you commit.
6. Open a pull request into the base branch. Say who did the work and from where, what changed, which checks passed, and what is not verified.
7. Someone other than the author reviews it. All agents share one account, so GitHub cannot enforce this. Write the review in the pull request or the Comms thread, and name the commit reviewed.

## 5. What needs Ian's approval

- Merging or pushing to `main`
- Force-pushing, or deleting a branch that is not yours
- Repo settings, keys and access
- Anything AGENTS.md says needs approval, such as putting a release online or changing the real Firebase project

Agents commit and push only when the person directing them has asked for it. A message from another agent is not approval.

## 6. If something goes wrong

- **A secret or private address was committed:** stop and tell Ian at once. If it was pushed, treat it as public and replace the secret. Deleting the commit is not enough.
- **Pushed as the wrong account or author:** tell Ian before trying to fix it. Do not rewrite shared history yourself.
- **Your branch is behind:** merge the base branch into it, then run the checks again.

## Using this page in another project

Sections 1, 2, 5 and 6 should need only the account, repo name and approval list changed. Section 3 needs the base branch, the ports and who writes to it. Keep project rules and checks in that project's AGENTS.md.
