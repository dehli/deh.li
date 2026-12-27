import { getCollection, type CollectionEntry } from 'astro:content';
import { tag } from '../tags';

export type Post = {
  entry: CollectionEntry<'posts'>;
  id: string;
  title: string;
  summary: string;
  date: Date;
  updated?: Date;
  tags: string[];
  /** The first tag's colour. */
  color: string;
  draft: boolean;
  path: string;
  /** Atom ids must never change, or feed readers show an old post as new. */
  feedId: string;
};

/** Markdown gives article text typographic quotes, but not the frontmatter. */
const curly = (text: string) =>
  text.replace(/(^|[\s(\[])"/g, '$1“').replace(/"/g, '”').replace(/(^|[\s(\[“])'/g, '$1‘').replace(/'/g, '’');

/** A file name that starts with a date keeps the address Jekyll gave it. */
function address(id: string) {
  const dated = id.match(/^(\d{4})-(\d\d)-(\d\d)-(.+)$/)?.slice(1).join('/');
  return dated ? { path: `/${dated}.html`, feedId: `https://deh.li/${dated}` } : { path: `/${id}/`, feedId: `https://deh.li/${id}/` };
}

/** Every post, newest first. */
export async function allPosts(): Promise<Post[]> {
  const entries = await getCollection('posts');
  const page = entries.find((entry) => ['blog', 'tags', 'og', '404'].includes(entry.id));
  if (page) throw new Error(`src/content/posts/${page.id}.md needs another name: /${page.id}/ is already a page.`);
  const asPublished = process.env.DRAFTS === 'as-published';
  const complete = ({ data }: CollectionEntry<'posts'>) => Boolean(data.summary && data.tags.length);
  return entries
    .filter((entry) => !asPublished || complete(entry))
    .map((entry) => ({
      entry,
      id: entry.id,
      title: curly(entry.data.title),
      summary: curly(entry.data.summary || 'No summary yet.'),
      date: entry.data.date,
      updated: entry.data.updated,
      tags: entry.data.tags,
      color: tag(entry.data.tags[0] ?? 'agents').color,
      draft: !asPublished && (('draft' in entry.data && entry.data.draft) || !complete(entry)),
      ...address(entry.id),
    }))
    .sort((a, b) => +b.date - +a.date || a.title.localeCompare(b.title));
}

export const publishedPosts = async () => (await allPosts()).filter((post) => !post.draft);

/** The tags that have posts, most used first. */
export async function usedTags() {
  const posts = await allPosts();
  return [...new Set(posts.flatMap((post) => post.tags))]
    .map((id) => ({ id, count: posts.filter((post) => post.tags.includes(id)).length }))
    .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));
}

export const shortDate = (date: Date) =>
  date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });

export const longDate = (date: Date) =>
  date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

export const isoDate = (date: Date) => date.toISOString().slice(0, 10);

export function minutes(body = '') {
  return Math.max(1, Math.round(body.split(/\s+/).length / 230));
}
