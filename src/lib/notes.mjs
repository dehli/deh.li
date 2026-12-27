import { homedir } from 'node:os';
import { join } from 'node:path';

/** Where the posts are written. `scripts/sync-posts.mjs` copies the finished ones into this repository. */
export const notesDir = process.env.POSTS_DIR ?? join(homedir(), 'home/notes/posts');
export const fromNotes = Boolean(process.env.DRAFTS);
