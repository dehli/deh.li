import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { fromNotes, notesDir } from './lib/notes.mjs';

const title = z.string().max(90);
const summary = z.string().max(200);
const tags = z.array(z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lower-case words joined by hyphens'));

// Strict, so a misspelt field fails the build instead of doing nothing.
const finished = z.strictObject({ title, summary, tags: tags.min(1), date: z.date(), updated: z.date().optional() });

// Today in local time, held at midnight UTC like the dates in the posts.
const today = new Date(new Date().toLocaleDateString('en-CA'));
const inProgress = z.strictObject({
  title: title.default('Untitled'),
  summary: summary.default(''),
  tags: tags.default([]),
  date: z.date().default(today),
  updated: z.date().optional(),
  draft: z.boolean().default(false),
  evidence: z.string().optional(),
  x: z.string().optional(),
  thread: z.array(z.string()).optional(),
  linkedin: z.string().optional(),
});

const posts = defineCollection({
  loader: glob({
    base: fromNotes ? notesDir : './src/content/posts',
    pattern: '[^_]*.md',
    // The default id is lower-cased, which would break /2013/12/18/Luna-Racing.html.
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
  schema: fromNotes ? inProgress : finished,
});

export const collections = { posts };
