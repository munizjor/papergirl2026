export type ControlRole = "left" | "right" | "throw" | "jump" | "forward";
export type ControlSample = { left: boolean; right: boolean; throw: boolean; jump: boolean; forward: boolean };

type Contact = { role: ControlRole; sequence: number };

/** Independent contact state. One released contact never clears another; latest steering press wins. */
export class ControlState {
  private contacts = new Map<string, Contact>();
  private sequence = 0;
  private edges = { throw: false, jump: false };
  private listeners = new Set<() => void>();
  subscribe(fn: () => void) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  private changed() { for (const listener of this.listeners) listener(); }
  press(id: string, role: ControlRole) {
    if (this.contacts.get(id)?.role === role) return;
    this.contacts.set(id, { role, sequence: ++this.sequence });
    if (role === "throw" || role === "jump") this.edges[role] = true;
    this.changed();
  }
  release(id: string) { if (this.contacts.delete(id)) this.changed(); }
  pressKey(role: ControlRole, key: string = role) { this.press(`key:${key}`, role); }
  releaseKey(role: ControlRole, key: string = role) { this.release(`key:${key}`); }
  has(id: string) { return this.contacts.has(id); }
  role(id: string) { return this.contacts.get(id)?.role; }
  reconcileTouches(identifiers: Iterable<number>) { const present = new Set(Array.from(identifiers, id => `touch:${id}`)); for (const id of this.contacts.keys()) if (id.startsWith("touch:") && !present.has(id)) this.release(id); }
  active(role: ControlRole) {
    if (role === "left" || role === "right") {
      let winner: Contact | undefined;
      for (const c of this.contacts.values()) if ((c.role === "left" || c.role === "right") && (!winner || c.sequence > winner.sequence)) winner = c;
      return winner?.role === role;
    }
    return Array.from(this.contacts.values()).some(c => c.role === role);
  }
  sample(): ControlSample {
    const input = { left: this.active("left"), right: this.active("right"), throw: this.edges.throw, jump: this.edges.jump, forward: this.active("forward") };
    this.edges.throw = this.edges.jump = false;
    return input;
  }
  clear() { this.contacts.clear(); this.edges.throw = this.edges.jump = false; this.changed(); }
}

function roleOf(node: Element | null): ControlRole | undefined {
  const value = node?.closest<HTMLElement>("[data-control]")?.dataset.control;
  if (value === "left" || value === "right" || value === "throw" || value === "jump" || value === "forward") return value;
}

/** iOS uses TouchEvent identifiers, mouse/pen use pointer ids. Global release/cancel covers capture failures. */
export function bindControlButtons(doc: Document, state: ControlState, enabled: () => boolean) {
  const win = doc.defaultView!;
  const buttons = Array.from(doc.querySelectorAll<HTMLElement>("[data-control]"));
  const touchCapable = "ontouchstart" in win || win.navigator.maxTouchPoints > 0;
  function paint() { for (const b of buttons) { const role = roleOf(b); b.classList.toggle("active", !!role && state.active(role)); } }
  const unsub = state.subscribe(paint);
  const cleanup: (() => void)[] = [unsub];
  function listen(target: EventTarget, name: string, handler: EventListener, options?: AddEventListenerOptions) {
    target.addEventListener(name, handler, options); cleanup.push(() => target.removeEventListener(name, handler, options));
  }
  const global = { capture: true, passive: false };
  const clear = () => state.clear();
  for (const b of buttons) {
    const role = roleOf(b)!;
    listen(b, "touchstart", ((e: TouchEvent) => {
      if (!enabled()) return;
      e.preventDefault();
      state.reconcileTouches(Array.from(e.touches, t => t.identifier));
      for (const t of Array.from(e.changedTouches)) state.press(`touch:${t.identifier}`, role);
    }) as EventListener, { passive: false });
    listen(b, "pointerdown", ((e: PointerEvent) => {
      if (touchCapable && e.pointerType === "touch") return;
      if (!enabled() || (e.pointerType === "mouse" && e.button !== 0)) return;
      e.preventDefault();
      state.press(`pointer:${e.pointerId}`, role);
      try { b.setPointerCapture(e.pointerId); } catch { /* global release remains authoritative */ }
    }) as EventListener, { passive: false });
    listen(b, "lostpointercapture", ((e: PointerEvent) => state.release(`pointer:${e.pointerId}`)) as EventListener);
    listen(b, "contextmenu", ((e: Event) => e.preventDefault()) as EventListener);
  }
  const releasePointer = ((e: PointerEvent) => state.release(`pointer:${e.pointerId}`)) as EventListener;
  listen(win, "pointerup", releasePointer, global);
  listen(win, "pointercancel", releasePointer, global);
  listen(win, "pointermove", ((e: PointerEvent) => {
    const id = `pointer:${e.pointerId}`;
    if (e.pointerType === "mouse" && e.buttons === 0) state.release(id);
    if (!state.has(id)) return;
    const role = roleOf(doc.elementFromPoint(e.clientX, e.clientY));
    if (!role || ((role === "throw" || role === "jump" || role === "forward") && role !== state.role(id))) state.release(id);
    else if (role === "left" || role === "right") state.press(id, role);
  }) as EventListener, global);
  const releaseTouch = ((e: TouchEvent) => { let matched = false; for (const t of Array.from(e.changedTouches)) { const id = `touch:${t.identifier}`; if (state.has(id)) { matched = true; state.release(id); } } state.reconcileTouches(Array.from(e.touches, t => t.identifier)); if (matched && e.cancelable) e.preventDefault(); }) as EventListener;
  listen(win, "touchend", releaseTouch, global);
  listen(win, "touchcancel", releaseTouch, global);
  listen(win, "touchmove", ((e: TouchEvent) => {
    for (const t of Array.from(e.changedTouches)) {
      const id = `touch:${t.identifier}`;
      if (!state.has(id)) continue;
      if (e.cancelable) e.preventDefault();
      const role = roleOf(doc.elementFromPoint(t.clientX, t.clientY));
      if (!role || ((role === "throw" || role === "jump" || role === "forward") && role !== state.role(id))) state.release(id);
      else if (role === "left" || role === "right") state.press(id, role);
    }
    // Reconcile stale contacts against the browser’s actual remaining fingers.
    state.reconcileTouches(Array.from(e.touches, t => t.identifier));
  }) as EventListener, global);
  for (const event of ["blur", "pagehide", "orientationchange"]) listen(win, event, clear);
  listen(doc, "visibilitychange", () => { if (doc.hidden) clear(); });
  paint();
  return () => { for (const f of cleanup) f(); state.clear(); };
}
