import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

const script = new URL('./sync-posts.mjs', import.meta.url).pathname;
const post = (extra = '', body = 'Words.') => `---\ntitle: "T"\ntags: [git]\nsummary: "S"\ndate: 2026-01-02\n${extra}---\n\n${body}\n`;
let root;
const file = (path) => join(root, path);
const write = (path, text) => {
  mkdirSync(dirname(file(path)), { recursive: true });
  writeFileSync(file(path), text);
};
const read = (path) => readFileSync(file(path), 'utf8');
const sync = (...args) => {
  const run = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', env: { ...process.env, POSTS_DIR: file('notes'), SITE_POSTS_DIR: file('site'), DESK: file('desk') } });
  return { code: run.status, out: run.stdout + run.stderr };
};
const desk = (text) => {
  write('desk', `#!/bin/sh\n${text}\n`);
  chmodSync(file('desk'), 0o755);
};

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'posts-'));
  desk('exit 0');
  write('notes/live.md', post());
  write('site/live.md', post());
});
afterEach(() => rmSync(root, { recursive: true }));

test('copies finished posts and drops the draft line', () => {
  write('notes/new.md', post('draft: false\n'));
  const { code, out } = sync();
  assert.equal(code, 0, out);
  assert.equal(read('site/new.md'), post());
  assert.match(out, /New: new/);
});

test('keeps back anything that might be a draft', () => {
  ['true', 'True', 'yes', 'soon', '"true"', ''].forEach((value, i) => write(`notes/draft-${i}.md`, post(`draft: ${value}\n`)));
  write('notes/_hidden.md', post());
  write('notes/blank.md', 'Just an idea.\n');
  write('notes/undated.md', post().replace(/date:.*\n/, ''));
  const { code, out } = sync();
  assert.equal(code, 0, out);
  for (const name of ['draft-0', 'draft-1', 'draft-2', 'draft-3', 'draft-4', 'draft-5', '_hidden', 'blank', 'undated']) assert.ok(!existsSync(file(`site/${name}.md`)), name);
  assert.match(out, /undated\.md was left out: no date/);
});

test('leaves everything private in the header behind', () => {
  const secret = 'draft: false\nevidence: "[[posts/evidence/new|e]]"\n# a private remark\nx: |\n  SECRET one\n\n  title: "SECRET"\nthread:\n  - |\n    SECRET two\n- SECRET three\nlinkedin: "SECRET"\nmood: SECRET\nupdated: 2026-01-03\n';
  write('notes/new.md', post(secret));
  const { code, out } = sync();
  assert.equal(code, 0, out);
  assert.equal(read('site/new.md'), post('updated: 2026-01-03\n'));
  assert.match(out, /doesn't use mood/);
});

test('keeps a tag list written over several lines', () => {
  const text = post().replace('tags: [git]', 'tags:\n- git\n- emacs');
  write('notes/new.md', text);
  assert.equal(sync().code, 0);
  assert.equal(read('site/new.md'), text);
});

test('takes a post down when it becomes a draft again', () => {
  write('notes/other.md', post());
  write('notes/live.md', post('draft: true\n'));
  assert.match(sync().out, /Taken down: live/);
  assert.ok(!existsSync(file('site/live.md')));
});

test('stops when a live post loses part of its header', () => {
  write('notes/live.md', post().replace(/date:.*\n/, ''));
  const { code, out } = sync();
  assert.equal(code, 1);
  assert.match(out, /no date any more/);
  assert.ok(existsSync(file('site/live.md')));
});

test('copies only the pictures that finished posts use', () => {
  write('notes/images/a.png', 'a');
  write('notes/images/secret.png', 's');
  write('site/images/old.png', 'o');
  write('notes/live.md', post('', '![A](./images/a.png)'));
  write('notes/draft.md', post('draft: true\n', '![S](./images/secret.png)'));
  assert.equal(sync().code, 0);
  assert.ok(existsSync(file('site/images/a.png')));
  assert.ok(!existsSync(file('site/images/secret.png')));
  assert.ok(!existsSync(file('site/images/old.png')));
});

test('writes nothing when a picture is missing, outside the folder, or a name is wrong', () => {
  write('private.png', 'p');
  for (const [name, body] of [['new', '![A](images/none.png)'], ['new', '![A](../private.png)'], ['My Post', 'Words.']]) {
    write(`notes/${name}.md`, post('', body));
    const { code, out } = sync();
    assert.equal(code, 1, out);
    assert.match(out, /Nothing was copied/);
    assert.ok(!existsSync(file(`site/${name}.md`)));
    rmSync(file(`notes/${name}.md`));
  }
});

test('writes nothing when the private check says no or is missing', () => {
  write('notes/new.md', post());
  desk('echo "a client name"; exit 1');
  assert.match(sync().out, /Nothing was copied[\s\S]*a client name/);
  desk('exit 3');
  assert.match(sync().out, /the check didn't run/);
  rmSync(file('desk'));
  assert.equal(sync().code, 1);
  assert.ok(!existsSync(file('site/new.md')));
  assert.equal(sync('--unchecked').code, 0);
  assert.ok(existsSync(file('site/new.md')));
});

test('leaves the site alone when the notes are missing or empty', () => {
  rmSync(file('notes/live.md'));
  assert.equal(sync().code, 1);
  rmSync(file('notes'), { recursive: true });
  assert.equal(sync().code, 1);
  assert.ok(existsSync(file('site/live.md')));
});

test('names tags no post has used before, however the list is written', () => {
  write('notes/new.md', post().replace('tags: [git]', 'tags:\n  - git\n  - fresh-tag'));
  assert.match(sync().out, /New tags: fresh-tag\./);
});
