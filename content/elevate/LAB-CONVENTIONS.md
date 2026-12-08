# Local lab conventions

Course projects run on the learner's own machine. Elevate shows the steps; it never runs the project, and never asks for the learner's credentials.

## Every step has

| Field | Rule |
| --- | --- |
| `instruction` | One action, in the imperative: "Create", "Run", "Open". |
| `file` | The path from the project root (`app/products/page.tsx`) whenever the step edits a file. |
| `code` | Exactly what to type or paste: a whole command, or the whole file or block being changed. No `...` the learner must fill in. |
| `expect` | What they should see if it worked: terminal output, a page at a URL, or a document in the database. Specific enough to compare against. |

Group steps into sections of 3 to 8. Put explanation in section `prose`, not inside steps.

## Commands

- One command per step. Give the macOS/Linux form; when Windows differs, say so in `instruction` or move it to the setup lab.
- Use the project's package manager consistently (`npm` unless the course says otherwise).
- Long-running commands (`npm run dev`) say which terminal to keep open.

## Secrets

- Every secret (MongoDB URI, S3 keys) lives in `.env.local`, set up in "Set up your computer".
- Steps refer to secrets by variable name only (`process.env.MONGODB_URI`). Never print one in `expect`.
- Never ask the learner to paste a secret, a connection string or terminal output containing one into Elevate, the notepad or a prompt pill.
- Remind them once per course that `.env.local` stays out of git (`create-next-app` ignores it already).

## Checkpoints

End each section with a step whose `expect` proves the section worked end to end (a page renders, a document appears in Atlas, an image loads from the bucket). Learners tick it only when they see it.

## Step ids

Ids default to `section.step` (`2.3`). If one node has two labs, give the second lab explicit ids (`b1`, `b2`, …) so ticks do not collide. The validator rejects duplicates.
