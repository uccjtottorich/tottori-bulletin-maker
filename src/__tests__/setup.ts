function createMemoryStorage(): Storage {
  const store = new Map<string, string>()

  const api: Storage = {
    get length() {
      return store.size
    },
    clear() {
      store.clear()
    },
    getItem(key: string) {
      const k = String(key)
      return store.has(k) ? (store.get(k) ?? null) : null
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null
    },
    removeItem(key: string) {
      store.delete(String(key))
    },
    setItem(key: string, value: string) {
      store.set(String(key), String(value))
    },
  }

  return new Proxy(api, {
    ownKeys() {
      return Array.from(store.keys())
    },
    getOwnPropertyDescriptor(_target, prop) {
      if (typeof prop === 'string' && store.has(prop)) {
        return {
          enumerable: true,
          configurable: true,
          value: store.get(prop),
        }
      }
      return Object.getOwnPropertyDescriptor(api, prop)
    },
  })
}

if (typeof globalThis.localStorage === 'undefined') {
  const ls = createMemoryStorage()
  Object.defineProperty(globalThis, 'localStorage', {
    value: ls,
    configurable: true,
    writable: true,
  })
  if (typeof window !== 'undefined') {
    Object.defineProperty(window, 'localStorage', {
      value: ls,
      configurable: true,
      writable: true,
    })
  }
}

if (typeof globalThis.sessionStorage === 'undefined') {
  const ss = createMemoryStorage()
  Object.defineProperty(globalThis, 'sessionStorage', {
    value: ss,
    configurable: true,
    writable: true,
  })
  if (typeof window !== 'undefined') {
    Object.defineProperty(window, 'sessionStorage', {
      value: ss,
      configurable: true,
      writable: true,
    })
  }
}

if (typeof URL.createObjectURL !== 'function') {
  Object.defineProperty(URL, 'createObjectURL', {
    value: () => 'blob:mock',
    configurable: true,
    writable: true,
  })
}

if (typeof URL.revokeObjectURL !== 'function') {
  Object.defineProperty(URL, 'revokeObjectURL', {
    value: () => {},
    configurable: true,
    writable: true,
  })
}

if (typeof globalThis.ResizeObserver === 'undefined') {
  class ResizeObserverMock {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.defineProperty(globalThis, 'ResizeObserver', {
    value: ResizeObserverMock,
    configurable: true,
    writable: true,
  })
}

if (typeof Blob !== 'undefined' && typeof Blob.prototype.text !== 'function') {
  Object.defineProperty(Blob.prototype, 'text', {
    configurable: true,
    writable: true,
    value: async function text(this: Blob) {
      const implSym = Object.getOwnPropertySymbols(this).find(
        (s) => s.description === 'impl',
      )
      const impl = implSym
        ? (this as unknown as Record<symbol, { _buffer?: Uint8Array }>)[implSym]
        : undefined
      if (impl?._buffer) {
        return new TextDecoder().decode(impl._buffer)
      }
      return new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result ?? ''))
        reader.onerror = () => reject(reader.error)
        reader.readAsText(this, 'utf-8')
      })
    },
  })
}

if (
  typeof Element !== 'undefined' &&
  typeof Element.prototype.scrollIntoView !== 'function'
) {
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    configurable: true,
    writable: true,
    value: () => {},
  })
}
