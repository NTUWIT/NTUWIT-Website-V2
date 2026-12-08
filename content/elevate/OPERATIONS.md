# Making an Elevate course

From brain dump to published, in one sitting. All generation happens in your own Claude chat (Opus 5.5). Nothing in this repository calls an AI API.

You need: the repo checked out, `yarn install` done, a `.env` with `DATABASE_URL` (for publishing only), and admin access to the site.

Every command below takes the course slug, for example `first-shop`. The course lives in `content/elevate/<slug>/`.

## 1. Brain dump (you)

```sh
mkdir -p content/elevate/first-shop
cp content/elevate/COURSE-TEMPLATE.md content/elevate/first-shop/braindump.md
```

Fill it in, in any order. The resource table matters most: the chat can only use resources listed there, by id. For hands-on courses, list every tool learners install and how to check it works.

## 2. Outline (chat, stage 1)

Open a new Claude chat, or a Claude Project with `braindump.md` added as project knowledge (later chats then see the same notes).

```sh
yarn -s elevate:prompt first-shop | pbcopy
```

Paste it in. The chat returns the outline as JSON. Read it: units in a sensible order, each node 5 to 15 minutes, prerequisites right. Edit anything, then save it as `content/elevate/first-shop/outline.json`. **This is the approval.** The validator rejects any node not in it.

## 3. Course metadata (chat)

```sh
yarn -s elevate:prompt first-shop --course | pbcopy
```

Save the reply as `content/elevate/first-shop/course.json`. Check the resource URLs are exactly yours, and that the setup lab covers every tool for macOS, Windows and Linux.

## 4. Nodes (chat, stage 2, one at a time)

For each node id in the outline:

```sh
yarn -s elevate:prompt first-shop --node n-product-grid | pbcopy
```

Save each reply as `content/elevate/first-shop/nodes/<node id>.json`. Stay in the same chat (or Project) so the notes carry over.

Validate as you go. It reads `course.json`, `outline.json` and every file in `nodes/`:

```sh
yarn check:elevate content/elevate/first-shop
```

Every error names the node and the field and says what to fix. Fix it by hand, or paste the error back into the chat and ask for that node again. Lines starting `✗` block publishing.

## 5. Second pass (fresh chat)

Open a **new** chat that has never seen the answers.

```sh
yarn -s elevate:prompt first-shop --check | pbcopy
```

Save the reply as `content/elevate/first-shop/second-pass.json`, then run `yarn check:elevate content/elevate/first-shop` again. Lines starting `?` are items where the fresh chat disagreed with the key. Look at every one: either the key is wrong (fix the node) or the question is ambiguous (reword it).

## 6. Review (you, on the site)

Open `/admin/elevate/courses/first-shop/review` while running the site locally (`yarn dev`). Read every node as at least two classes with the "view as" switcher. Answers are shown. Second-pass flags and the diff against the last published version are on the same page.

When you are happy, put your name in the pack:

```json
"review": { "reviewer": "Your Name", "reviewedAt": "2026-11-15" }
```

in `course.json` (or `pack.json`).

## 7. Publish

```sh
yarn elevate:publish content/elevate/first-shop
```

It validates again, checks every video still allows embedding, and refuses to publish without a reviewer. Published versions never change. To fix a typo later, edit the files, bump `"version"` in `course.json`, review, and publish again. Learners mid-unit stay on their version until the unit ends.

## Troubleshooting

| You see | Do |
| --- | --- |
| `Outline: node "x" is not in the approved outline.json` | Add it to the outline (and approve it), or delete the node file. |
| `Resources: ... contains a web address` | Replace the URL with a resource id from the table. |
| `Widgets: "x" is not built yet` | Use a diagram block and add a widgetWish. |
| `Refused: ... already published with different content` | Bump `version`. |
| `Not published: set review.reviewer` | Do step 6. |
