import { describe, it, expect, beforeEach } from 'vitest'
import { loadAllSaves, saveToSlot, deleteSlot, loadTheme, saveTheme } from '../../src/utils/storage'
import { GAME_CONFIG } from '../../src/config/gameConfig'

describe('storage utils', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  describe('loadAllSaves', () => {
    it('should return empty slots when no saves exist', () => {
      const saves = loadAllSaves()
      expect(saves.length).toBe(GAME_CONFIG.storage.maxSlots)
      expect(saves.every(s => s === null)).toBe(true)
    })

    it('should handle corrupted data gracefully', () => {
      localStorage.setItem(GAME_CONFIG.storage.savesKey, 'invalid json')
      const saves = loadAllSaves()
      expect(saves.length).toBe(GAME_CONFIG.storage.maxSlots)
      expect(saves.every(s => s === null)).toBe(true)
    })

    it('should pad with nulls if fewer slots than max', () => {
      const partialSaves = [{ name: 'Test', gameState: {} }]
      localStorage.setItem(GAME_CONFIG.storage.savesKey, JSON.stringify(partialSaves))
      const saves = loadAllSaves()
      expect(saves.length).toBe(GAME_CONFIG.storage.maxSlots)
      expect(saves[0]).not.toBeNull()
      expect(saves[1]).toBeNull()
    })
  })

  describe('saveToSlot', () => {
    it('should save to correct slot', () => {
      const payload = { name: 'Slot 1', gameState: { day: 10 } }
      saveToSlot(0, payload)

      const saves = loadAllSaves()
      expect(saves[0]).not.toBeNull()
      expect(saves[0].name).toBe('Slot 1')
      expect(saves[0].gameState.day).toBe(10)
      expect(saves[0].savedAt).toBeDefined()
    })

    it('should overwrite existing slot', () => {
      saveToSlot(1, { name: 'Old', gameState: {} })
      saveToSlot(1, { name: 'New', gameState: { day: 5 } })

      const saves = loadAllSaves()
      expect(saves[1].name).toBe('New')
      expect(saves[1].gameState.day).toBe(5)
    })
  })

  describe('deleteSlot', () => {
    it('should delete specific slot', () => {
      saveToSlot(0, { name: 'Test', gameState: {} })
      expect(loadAllSaves()[0]).not.toBeNull()

      deleteSlot(0)
      expect(loadAllSaves()[0]).toBeNull()
    })

    it('should not affect other slots when deleting', () => {
      saveToSlot(0, { name: 'Slot 0', gameState: {} })
      saveToSlot(1, { name: 'Slot 1', gameState: {} })

      deleteSlot(0)
      const saves = loadAllSaves()
      expect(saves[0]).toBeNull()
      expect(saves[1]).not.toBeNull()
      expect(saves[1].name).toBe('Slot 1')
    })
  })

  describe('theme storage', () => {
    it('should return default theme when none set', () => {
      expect(loadTheme()).toBe('light')
    })

    it('should save and load theme correctly', () => {
      saveTheme('dark')
      expect(loadTheme()).toBe('dark')

      saveTheme('light')
      expect(loadTheme()).toBe('light')
    })
  })
})
