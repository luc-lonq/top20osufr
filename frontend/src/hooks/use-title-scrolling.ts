import { useSyncExternalStore } from 'react'

const KEY = 'title-scrolling'
const listeners = new Set<() => void>()

function read() {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

let enabled = read()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function setEnabled(next: boolean) {
  enabled = next
  listeners.forEach((listener) => listener())
  try {
    localStorage.setItem(KEY, next ? 'on' : 'off')
  } catch {
    return
  }
}

export function useTitleScrolling() {
  return [useSyncExternalStore(subscribe, () => enabled), setEnabled] as const
}
