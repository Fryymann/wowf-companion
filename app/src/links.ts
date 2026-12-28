import { h } from './dom.ts';

export const links = (list: { name: string; url: string }[]) => list.flatMap((l, i) => [i ? ', ' : '', h('a', { href: l.url, target: '_blank', rel: 'noopener' }, l.name)]);
