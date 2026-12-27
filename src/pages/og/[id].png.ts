import type { APIRoute } from 'astro';
import { allPosts } from '../../lib/posts';
import { tagImage } from '../../lib/og';

export async function getStaticPaths() {
  return [
    { params: { id: 'home' }, props: { color: '#0b5cab', small: 'my name is', written: 'C.P. Dehli' } },
    ...(await allPosts()).map((post) => ({
      params: { id: post.id },
      props: { color: post.color, small: 'my title is', written: post.title },
    })),
  ];
}

export const GET: APIRoute = async ({ props }) =>
  new Response(new Uint8Array(await tagImage(props as Parameters<typeof tagImage>[0])), {
    headers: { 'Content-Type': 'image/png' },
  });
