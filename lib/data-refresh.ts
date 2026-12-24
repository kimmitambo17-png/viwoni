export const DATA_CHANGED_EVENT = "viwoni:changed";

export function subscribeToDataChanges(listener: () => void, target: EventTarget = window): () => void {
  const handler = () => listener();
  target.addEventListener(DATA_CHANGED_EVENT, handler);
  return () => target.removeEventListener(DATA_CHANGED_EVENT, handler);
}

export function notifyDataChanged(target: EventTarget = window): void {
  target.dispatchEvent(new Event(DATA_CHANGED_EVENT));
}
