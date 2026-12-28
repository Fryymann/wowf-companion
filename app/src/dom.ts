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

/** Redraws, then puts keyboard focus and the text cursor back where they were. What the player just used stays in place on the screen, even when something new appears above it. `beside` finds a part that scrolls by itself: it keeps its own place, and using it never moves the page. */
export function redraw(root: HTMLElement, content: Child[], beside: string) {
  const was = document.activeElement as HTMLTextAreaElement | null;
  const id = was && root.contains(was) ? was.id : '';
  const range = id && 'selectionStart' in was! ? [was.selectionStart, was.selectionEnd] as const : null;
  const top = id ? was!.getBoundingClientRect().top : 0;
  const scrolled = root.querySelector(beside)?.scrollTop ?? 0;
  root.replaceChildren(h('div', null, ...content));
  const part = root.querySelector(beside);
  if (part) part.scrollTop = scrolled;
  if (!id) return;
  const now = document.getElementById(id) as HTMLTextAreaElement | null;
  now?.focus({ preventScroll: true });
  if (now && top >= 0 && top < innerHeight) {
    const moved = now.getBoundingClientRect().top - top;
    // On a phone that part is not sticky and scrolls with the page.
    if (part?.contains(now) && getComputedStyle(part).position === 'sticky') part.scrollTop += moved; else scrollBy(0, moved);
  }
  if (range?.[0] != null && now && 'setSelectionRange' in now) now.setSelectionRange(range[0], range[1]);
}

/**
 * A browser drops a click when its button is replaced between press and release, so drawing waits for the click.
 * Some presses never end, such as one that opens a native menu, so it waits a second at most.
 */
export function holdWhilePressed(draw: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined, late = false;
  const wait = (ms: number) => { clearTimeout(timer); timer = setTimeout(release, ms); };
  function release() {
    clearTimeout(timer); timer = undefined;
    if (late) { late = false; draw(); }
  }
  addEventListener('pointerdown', () => wait(1000), true);
  // On a touch screen the click can come a moment after the finger lifts.
  addEventListener('pointerup', () => wait(50), true);
  addEventListener('pointercancel', release, true);
  addEventListener('click', release);
  return () => { if (timer === undefined) draw(); else late = true; };
}

export function dialog(title: string, content: Child[], actions: (close: () => void) => Child[]) {
  const d = h('dialog', { 'aria-labelledby': 'dialog-title' });
  const close = () => d.close();
  d.append(h('h2', { id: 'dialog-title' }, title), ...(h('div', null, ...content).childNodes), h('div', { class: 'actions' }, ...actions(close)));
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
}
