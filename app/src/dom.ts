export type Child = Node | string | number | false | null | undefined | Child[];
type Props = Record<string, unknown>;

/** Builds an element. Text always goes in as text, never as HTML, so saved notes cannot run code. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props | null, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === false || v === null || v === undefined) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'value' || k === 'checked') (el as unknown as Props)[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  el.append(...(children.flat(9) as Child[]).filter(c => c !== false && c !== null && c !== undefined).map(c => (c instanceof Node ? c : String(c))));
  return el;
}

/** Redraws, then puts keyboard focus and the text cursor back where they were. */
export function redraw(root: HTMLElement, content: Child[]) {
  const was = document.activeElement as HTMLTextAreaElement | null;
  const id = was && root.contains(was) ? was.id : '';
  const range = id && 'selectionStart' in was! ? [was.selectionStart, was.selectionEnd] as const : null;
  root.replaceChildren(h('div', null, ...content));
  if (!id) return;
  const now = document.getElementById(id) as HTMLTextAreaElement | null;
  now?.focus({ preventScroll: true });
  if (range?.[0] != null && now && 'setSelectionRange' in now) now.setSelectionRange(range[0], range[1]);
}

export function dialog(title: string, content: Child[], actions: (close: () => void) => Child[]) {
  const d = h('dialog', { 'aria-labelledby': 'dialog-title' });
  const close = () => d.close();
  d.append(h('h2', { id: 'dialog-title' }, title), ...(h('div', null, ...content).childNodes), h('div', { class: 'actions' }, ...actions(close)));
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
}
