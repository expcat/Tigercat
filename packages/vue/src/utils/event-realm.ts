/**
 * DOM class checks for event objects that may belong to another same-origin document.
 *
 * A layer teleported into a same-origin iframe receives the events that document's
 * own window dispatches. Those fail this realm's `instanceof Event` / `MouseEvent`,
 * and an event has no `ownerDocument` to read its window from, so once the fast
 * path fails each check reads what every realm produces the same way: the native
 * brand tag for an `Event`, the constructor on the event's own prototype chain for a
 * `MouseEvent`. Shared across this package's emits validators; not exported from the
 * package. Mirrors the private `node-realm.ts` in this directory.
 */

const EVENT_TAG = /^\[object (?:\w+)?Event\]$/

function isEvent(value: unknown): value is Event {
  return typeof Event !== 'undefined' && value instanceof Event
}

function isMouseEvent(value: unknown): value is MouseEvent {
  return typeof MouseEvent !== 'undefined' && value instanceof MouseEvent
}

/**
 * An `Event` of any realm, including every subtype (`MouseEvent`, `KeyboardEvent` ...).
 * The tag is a development-time check only: an object can fake it with `Symbol.toStringTag`.
 */
export function isEventOfAnyRealm(value: unknown): value is Event {
  if (isEvent(value)) return true
  return EVENT_TAG.test(Object.prototype.toString.call(value))
}

/**
 * A `MouseEvent` of any realm, subtypes included. A real click is a `PointerEvent` in
 * Chromium, Firefox and WebKit, whose tag no longer says "Mouse", so rather than a list
 * of subtype tags the fallback walks the event's own prototype chain: every realm's
 * `MouseEvent.prototype` carries a constructor named `MouseEvent`. Same development-time
 * nature as `isEventOfAnyRealm`: an object can fake it with a constructor of that name.
 */
export function isMouseEventOfAnyRealm(value: unknown): value is MouseEvent {
  if (isMouseEvent(value)) return true
  if (typeof value !== 'object' || value === null) return false
  let proto: object | null = Object.getPrototypeOf(value)
  while (proto) {
    const constructor = (proto as { constructor?: unknown }).constructor
    if (typeof constructor === 'function' && constructor.name === 'MouseEvent') return true
    proto = Object.getPrototypeOf(proto)
  }
  return false
}
