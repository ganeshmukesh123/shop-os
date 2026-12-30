# Onboarding guides

Guides for a new joiner, describing the code on `main`.

| Read | Document | Answers |
|---|---|---|
| First | `architecture-walkthrough.md` | What are the modules and layers? |
| Second | `code-walkthroughs.md` | What happens, function by function, when I click? |
| To try | `demo-walkthrough.md` | How do I see every flow with data (`pnpm dev:demo`)? |

## Keep them current

A pull request that **adds, changes or removes a flow** updates these guides in
the same pull request. A flow is anything a user or the app can start: a screen
action, an IPC command, a timer, a start-up or recovery step.

```
code change --> does a flow differ? --no--> nothing to do here
                       |
                      yes
                       v
     same PR: code + tests + spec docs + docs/onboarding
```

| Your change | Update in `code-walkthroughs.md` | Update in `architecture-walkthrough.md` |
|---|---|---|
| New flow | a new `W` section with steps and all cases; a row in Contents | the command list (8.4) and, for a main flow, section 11 |
| Changed flow | its steps, cases and cited lines | any section or diagram that shows it |
| Removed flow | delete the section and its Contents row | delete its rows and diagrams |
| New table, service, repository or screen | the flows that use it | its module section and the repository layout |
| Planned item now built | the "commands only" note, if any | section 16, "Not built yet" |

Rules:

- Number a new walkthrough next in sequence (after `W42` comes `W43`). Do not
  renumber old ones: other text links to them.
- Describe only what the pull request leaves on `main`, never planned work.
- In a stacked series, the pull request that makes the flow reachable carries
  the update.
- When a section is updated, update the "checked against" line at the top only
  if the whole document was re-checked.

Example: the pull request that adds the bill list screen turns `W24` ("List
bills and cancel a bill, commands only") into the screen's walkthrough, adds the
screen to section 10 and removes the two "no screen" rows in section 16.

### Counter access (005)

On the first launch after upgrading, the owner should set up the first account before handing over the counter. Enter the owner name and a four-to-six-digit PIN twice. Write down or print the one-time recovery code and keep it away from the computer. Confirm that it is saved, then sign in. No existing bills are reassigned.

Use **Lock** before stepping away. The current work stays mounted. Choose an account tile and enter its PIN using the keypad or keyboard to resume. **Sign out** clears the session. If the owner forgets the PIN, choose **Forgot owner PIN?**, enter the saved code, and choose a new PIN. Save the replacement code before signing in again. The previous code no longer works.

Cancellation and stock adjustments that require approval remain blocked pending the approval workflow.
