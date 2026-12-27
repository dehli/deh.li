import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';

const require = createRequire(import.meta.url);
const font = (path: string) => readFileSync(require.resolve(path));

const fonts = [
  { name: 'Marker', weight: 700 as const, data: font('@fontsource/shantell-sans/files/shantell-sans-latin-700-normal.woff') },
  { name: 'Label', weight: 800 as const, data: font('@fontsource/libre-franklin/files/libre-franklin-latin-800-normal.woff') },
  { name: 'Label', weight: 600 as const, data: font('@fontsource/libre-franklin/files/libre-franklin-latin-600-normal.woff') },
];

const box = (style: Record<string, unknown>, children: unknown) => ({
  type: 'div',
  props: { style: { display: 'flex', ...style }, children },
});

/** The link preview: a name tag in the post's colour with the title written on it. */
export async function tagImage({ color, small, written }: { color: string; small: string; written: string }) {
  const size = written.length < 14 ? 170 : written.length < 26 ? 116 : written.length < 48 ? 92 : 74;
  const tree = box(
    { width: 1200, height: 630, boxSizing: 'border-box', flexDirection: 'column', background: color, color: '#fff', padding: '0 28px' },
    [
      box({ flexDirection: 'column', alignItems: 'center', height: 178, justifyContent: 'center' }, [
        box({ fontFamily: 'Label', fontWeight: 800, fontSize: 104, lineHeight: 1 }, 'HELLO'),
        box({ fontFamily: 'Label', fontWeight: 600, fontSize: 36, lineHeight: 1, marginTop: 8 }, small),
      ]),
      box(
        { flex: 1, background: '#fff', color: '#18222e', alignItems: 'center', justifyContent: 'center', padding: '0 56px' },
        box(
          { fontFamily: 'Marker', fontWeight: 700, fontSize: size, lineHeight: 1.14, textAlign: 'center', justifyContent: 'center', textWrap: 'balance' },
          written,
        ),
      ),
      box({ height: 78, alignItems: 'center', justifyContent: 'center', fontFamily: 'Label', fontWeight: 600, fontSize: 32 }, small === 'my name is' ? 'deh.li' : 'C.P. Dehli, deh.li'),
    ],
  );
  const svg = await satori(tree as never, { width: 1200, height: 630, fonts });
  return new Resvg(svg).render().asPng();
}
