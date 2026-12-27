# deh.li

The source of [deh.li](https://deh.li). Astro, plain Markdown, no client-side JavaScript.

```sh
pnpm install
pnpm dev        # http://localhost:4380, with drafts marked as drafts, updates as you type
pnpm preview    # http://localhost:4381, the real build from the notes, as if every draft came out today
pnpm build      # builds dist/ and checks it
pnpm serve      # http://localhost:4381, dist/ as it would go live now, redirects included
```

## Publish a post

Posts are written in a private notes repository, in its `posts/` folder. `src/content/posts/` here is a copy of the finished ones, because that's all Netlify can see. Don't edit the copy.

```sh
pnpm posts      # copies the finished posts from the notes, checks them, and builds
```

Then commit and push. A post is finished when it has a title, tags, a summary and a date, and no `draft: true`:

```yaml
---
title: "Green checks that lie"
tags: [testing, git]  # the first one sets the page's colour
summary: "One or two sentences. Shown under the title, in lists and in link previews."
date: 2027-01-12
---
```

The header can hold more, such as the X and LinkedIn versions. Only `title`, `tags`, `summary`, `date` and `updated` are copied here.

The file name becomes the address: `green-checks.md` is served at `/green-checks/`. Everything copied here is public as soon as it's pushed, even with a date in the future.

`pnpm posts` copies nothing if a picture is missing, a file name wouldn't work as an address, or the private check finds something. That check is the `ready` command in a separate private repository. `POSTS_DIR` and `DESK` say where the notes and the check are.

## What the build checks

`scripts/check-site.mjs` fails the build when an address in `scripts/old-urls.txt` stops working, an internal link or section is missing, a page lacks its title, description or preview image, a page loads something from another site, a post is missing from the blog page, or a draft got in.

A file name that starts with a date, such as `2014-06-03-flippit.md`, is served at the address Jekyll gave it, `/2014/06/03/flippit.html`. Don't rename those files. New posts don't need a date in the name.

## Settings

- `src/site.ts`: name, accounts and the email sign-up, which is off. Set `mode` to `live` and `action` to your provider's form address to turn it on.
- `src/tags.ts`: colours for tags, and names like iOS that aren't the tag with a capital. A tag without a line here still works.
