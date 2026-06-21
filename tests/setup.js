import { beforeEach } from 'vitest'

class LocalStorageMock {
  constructor() {
    this.store = {}
  }
  getItem(key) {
    return this.store[key] || null
  }
  setItem(key, value) {
    this.store[key] = String(value)
  }
  removeItem(key) {
    delete this.store[key]
  }
  clear() {
    this.store = {}
  }
}

global.localStorage = new LocalStorageMock()

beforeEach(() => {
  Math.random = () => 0.5
  global.localStorage.clear()
})

export function setMockRandom(seed = 0.5) {
  Math.random = () => seed
}

export function mockRandomSequence(values) {
  let index = 0
  Math.random = () => {
    const val = values[index % values.length]
    index++
    return val
  }
}
