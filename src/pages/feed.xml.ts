import type { APIRoute } from 'astro';
import { render } from 'astro:content';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { publishedPosts } from '../lib/posts';
import { site } from '../site';

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const GET: APIRoute = async () => {
  const container = await AstroContainer.create();
  // The Jekyll feed held the ten newest posts. Adding older ones now would show them to subscribers as new.
  const posts = (await publishedPosts()).slice(0, 10);
  const entries = await Promise.all(
    posts.map(async (post) => {
      const { Content } = await render(post.entry);
      const html = (await container.renderToString(Content)).replace(/(src|href)="\/(?!\/)/g, `$1="${site.url}/`);
      const updated = (post.updated ?? post.date).toISOString();
      return `  <entry>
    <title>${escape(post.title)}</title>
    <link href="${site.url}${post.path}" rel="alternate" type="text/html"/>
    <published>${post.date.toISOString()}</published>
    <updated>${updated}</updated>
    <id>${post.feedId}</id>
    <author><name>${site.author}</name></author>
    <summary>${escape(post.summary)}</summary>
    <content type="html" xml:base="${site.url}${post.path}">${escape(html)}</content>
  </entry>`;
    }),
  );
  const newest = posts.map((post) => +(post.updated ?? post.date)).reduce((a, b) => Math.max(a, b), 0);
  return new Response(
    `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>deh.li</title>
  <subtitle>${escape(site.tagline)}</subtitle>
  <link href="${site.url}/feed.xml" rel="self" type="application/atom+xml"/>
  <link href="${site.url}/" rel="alternate" type="text/html"/>
  <updated>${new Date(newest).toISOString()}</updated>
  <id>${site.url}/feed.xml</id>
  <author><name>${site.author}</name></author>
${entries.join('\n')}
</feed>
`,
    { headers: { 'Content-Type': 'application/atom+xml; charset=utf-8' } },
  );
};
