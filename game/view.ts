export function sameValues<T extends object>(a: T, b: T) {
  return (Object.keys(a) as (keyof T)[]).every(key => Object.is(a[key], b[key]))
}

// React reads these fixed-shape snapshots, never the mutable simulation.
export class ViewStore<T extends object> {
  private listeners = new Set<() => void>()

  constructor(private value: T) {}

  snapshot = () => this.value

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  publish(next: T) {
    if (sameValues(this.value, next)) return
    this.value = next
    for (const listener of this.listeners) listener()
  }
}
