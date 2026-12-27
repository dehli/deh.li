import { realpathSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import { fromNotes, notesDir } from './src/lib/notes.mjs';

export default defineConfig({
  site: 'https://deh.li',
  // Its own cache, or a build from the notes would leave drafts and paths behind for the public one.
  cacheDir: fromNotes ? './node_modules/.astro-notes' : './node_modules/.astro',
  build: {
    // Old posts live at /2014/02/26/why-programming.html, so pages keep the shape of their source file.
    format: 'preserve',
    inlineStylesheets: 'always',
  },
  // Astro 7 drops the space between text and an inline element on the next line when this is on.
  compressHTML: false,
  devToolbar: { enabled: false },
  // Lets the dev server show the pictures that sit beside the posts in the notes.
  vite: fromNotes ? { server: { fs: { allow: ['.', realpathSync(notesDir)] } } } : {},
  markdown: {
    shikiConfig: {
      themes: { light: 'github-light-high-contrast', dark: 'github-dark-high-contrast' },
      langAlias: { elisp: 'emacs-lisp' },
      wrap: false,
    },
  },
});
