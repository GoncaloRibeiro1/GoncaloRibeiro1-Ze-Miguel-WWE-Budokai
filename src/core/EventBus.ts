// ============================================================
//  Typed publish/subscribe. E is a union of `{ type: ... }`
//  events (e.g. MatchEvent); `on('hit', fn)` gives fn exactly the
//  'hit' variant. Dispatch is synchronous: a handler runs inside
//  emit(), so a hit-stop set by a handler applies immediately.
//  Pure code (no DOM), so the model may use it.
// ============================================================

type Handler<E> = (e: E) => void;

export class EventBus<E extends { type: string }> {
  private handlers = new Map<E['type'], Handler<E>[]>();

  /** Subscribe to one event type. Returns a function that unsubscribes. */
  on<K extends E['type']>(type: K, fn: Handler<Extract<E, { type: K }>>): () => void {
    const h = fn as Handler<E>;
    const list = this.handlers.get(type) ?? [];
    list.push(h);
    this.handlers.set(type, list);
    return () => {
      const i = list.indexOf(h);
      if (i >= 0) list.splice(i, 1);
    };
  }

  emit(e: E) {
    const list = this.handlers.get(e.type);
    if (!list) return;
    for (const fn of [...list]) fn(e); // copy: a handler may unsubscribe while we loop
  }
}
