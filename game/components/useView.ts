import { useSyncExternalStore } from 'react'
import type { ViewStore } from '../view'

export function useView<T extends object>(view: ViewStore<T>) {
  return useSyncExternalStore(view.subscribe, view.snapshot, view.snapshot)
}
