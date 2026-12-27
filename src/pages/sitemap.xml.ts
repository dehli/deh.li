import type { APIRoute } from 'astro';
import { publishedPosts, usedTags, isoDate } from '../lib/posts';
import { site } from '../site';

export const GET: APIRoute = async () => {
  const posts = await publishedPosts();
  const urls = [
    ...['/', '/blog/', ...(await usedTags()).map(({ id }) => `/tags/${id}/`)].map((path) => `<url><loc>${site.url}${path}</loc></url>`),
    ...posts.map((post) => `<url><loc>${site.url}${post.path}</loc><lastmod>${isoDate(post.updated ?? post.date)}</lastmod></url>`),
  ];
  return new Response(
    `<?xml version="1.0" encoding="utf-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
};
