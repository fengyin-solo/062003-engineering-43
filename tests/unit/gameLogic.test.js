import { describe, it, expect, beforeEach } from 'vitest'
import {
  createInitialGameState,
  calcTraineeScore,
  getRelationship,
  setRelationship,
  getActiveTrainees,
  getDebutedTrainees,
  calcProfit,
  checkVictory,
  processDay,
  debutGroup,
  releaseSingle,
  resolvePoachingEvent,
  getRatingResults,
} from '../../src/utils/gameLogic'
import { GAME_CONFIG } from '../../src/config/gameConfig'
import { setMockRandom, mockRandomSequence } from '../setup'

describe('gameLogic - core functions', () => {
  describe('createInitialGameState', () => {
    it('should create valid initial state', () => {
      const state = createInitialGameState()
      expect(state.day).toBe(1)
      expect(state.money).toBe(GAME_CONFIG.initial.money)
      expect(state.fans).toBe(GAME_CONFIG.initial.fans)
      expect(state.trainees.length).toBe(GAME_CONFIG.initial.traineeCount)
      expect(state.groups.length).toBe(0)
      expect(state.gameStatus).toBe('playing')
      expect(state.logs.length).toBeGreaterThan(0)
    })

    it('should initialize all trainees with valid stats', () => {
      const state = createInitialGameState()
      for (const trainee of state.trainees) {
        expect(trainee.id).toBeDefined()
        expect(trainee.name).toBeDefined()
        expect(trainee.status).toBe('trainee')
        expect(trainee.fatigue).toBeGreaterThanOrEqual(0)
        expect(trainee.fatigue).toBeLessThanOrEqual(100)
        for (const stat of GAME_CONFIG.stats) {
          expect(trainee.stats[stat]).toBeGreaterThanOrEqual(GAME_CONFIG.initial.statMin)
          expect(trainee.stats[stat]).toBeLessThanOrEqual(GAME_CONFIG.initial.statMax)
        }
      }
    })

    it('should initialize relationships between all trainees', () => {
      const state = createInitialGameState()
      const trainees = state.trainees
      for (let i = 0; i < trainees.length; i++) {
        for (let j = i + 1; j < trainees.length; j++) {
          const key = trainees[i].id < trainees[j].id
            ? `${trainees[i].id}|${trainees[j].id}`
            : `${trainees[j].id}|${trainees[i].id}`
          expect(state.relationships[key]).toBeDefined()
          expect(state.relationships[key]).toBeGreaterThanOrEqual(GAME_CONFIG.relationships.min)
          expect(state.relationships[key]).toBeLessThanOrEqual(GAME_CONFIG.relationships.max)
        }
      }
    })
  })

  describe('calcTraineeScore', () => {
    it('should calculate score based on weighted stats', () => {
      const trainee = {
        stats: { vocal: 50, dance: 50, rap: 50, looks: 50, charm: 50 },
        fatigue: 0,
        stress: 0,
      }
      const score = calcTraineeScore(trainee)
      const expected = Math.round(
        50 * 0.22 + 50 * 0.22 + 50 * 0.16 + 50 * 0.2 + 50 * 0.2
      )
      expect(score).toBe(expected)
    })

    it('should apply fatigue penalty when exhausted', () => {
      const trainee = {
        stats: { vocal: 100, dance: 100, rap: 100, looks: 100, charm: 100 },
        fatigue: GAME_CONFIG.thresholds.fatigueExhausted + 1,
        stress: 0,
      }
      const score = calcTraineeScore(trainee)
      expect(score).toBeCloseTo(100 * 0.85, -1)
    })

    it('should apply stress penalty when high', () => {
      const trainee = {
        stats: { vocal: 100, dance: 100, rap: 100, looks: 100, charm: 100 },
        fatigue: 0,
        stress: GAME_CONFIG.thresholds.stressHigh + 1,
      }
      const score = calcTraineeScore(trainee)
      expect(score).toBeCloseTo(100 * 0.9, -1)
    })
  })

  describe('relationship functions', () => {
    it('getRelationship should return correct value', () => {
      const rels = { 't1|t2': 50 }
      expect(getRelationship(rels, 't1', 't2')).toBe(50)
      expect(getRelationship(rels, 't2', 't1')).toBe(50)
      expect(getRelationship(rels, 't1', 't3')).toBe(0)
    })

    it('setRelationship should clamp to min/max', () => {
      const rels = {}
      setRelationship(rels, 't1', 't2', 150)
      expect(getRelationship(rels, 't1', 't2')).toBe(GAME_CONFIG.relationships.max)
      setRelationship(rels, 't1', 't2', -150)
      expect(getRelationship(rels, 't1', 't2')).toBe(GAME_CONFIG.relationships.min)
    })
  })

  describe('getActiveTrainees / getDebutedTrainees', () => {
    it('should filter correctly', () => {
      const state = {
        trainees: [
          { id: 't1', status: 'trainee' },
          { id: 't2', status: 'debuted' },
          { id: 't3', status: 'left' },
        ],
      }
      expect(getActiveTrainees(state).map(t => t.id)).toEqual(['t1', 't2'])
      expect(getDebutedTrainees(state).map(t => t.id)).toEqual(['t2'])
    })
  })

  describe('calcProfit', () => {
    it('should calculate profit correctly', () => {
      expect(calcProfit({ totalRevenue: 10000, totalExpenses: 4000 })).toBe(6000)
      expect(calcProfit({ totalRevenue: 1000, totalExpenses: 5000 })).toBe(-4000)
    })
  })

  describe('checkVictory', () => {
    it('should return won when all conditions met', () => {
      const state = {
        day: 500,
        money: 10000,
        totalRevenue: 100000,
        totalExpenses: 50000,
        groups: new Array(GAME_CONFIG.victory.targetGroups).fill({}),
        trainees: [
          { id: 't1', status: 'debuted' },
          { id: 't2', status: 'debuted' },
        ],
      }
      expect(checkVictory(state)).toBe('won')
    })

    it('should return lost_groups when not enough groups after time limit', () => {
      const state = {
        day: GAME_CONFIG.victory.totalDays + 1,
        money: 10000,
        totalRevenue: 100000,
        totalExpenses: 50000,
        groups: [],
        trainees: [{ id: 't1', status: 'trainee' }],
      }
      expect(checkVictory(state)).toBe('lost_groups')
    })

    it('should return lost_profit when profit is negative after time limit', () => {
      const state = {
        day: GAME_CONFIG.victory.totalDays + 1,
        money: 10000,
        totalRevenue: 10000,
        totalExpenses: 50000,
        groups: new Array(GAME_CONFIG.victory.targetGroups).fill({}),
        trainees: [{ id: 't1', status: 'debuted' }],
      }
      expect(checkVictory(state)).toBe('lost_profit')
    })

    it('should return lost_bankrupt when money too low', () => {
      const state = {
        day: 100,
        money: -20001,
        totalRevenue: 0,
        totalExpenses: 0,
        groups: [],
        trainees: [{ id: 't1', status: 'trainee' }],
      }
      expect(checkVictory(state)).toBe('lost_bankrupt')
    })

    it('should return lost_empty when no active trainees or groups', () => {
      const state = {
        day: 100,
        money: 10000,
        totalRevenue: 0,
        totalExpenses: 0,
        groups: [],
        trainees: [{ id: 't1', status: 'left' }],
      }
      expect(checkVictory(state)).toBe('lost_empty')
    })

    it('should return null when game still in progress', () => {
      const state = {
        day: 100,
        money: 10000,
        totalRevenue: 0,
        totalExpenses: 0,
        groups: [],
        trainees: [{ id: 't1', status: 'trainee' }],
      }
      expect(checkVictory(state)).toBeNull()
    })
  })
})

describe('gameLogic - processDay', () => {
  let baseState

  beforeEach(() => {
    baseState = createInitialGameState()
    setMockRandom(0.1)
  })

  it('should advance day by 1', () => {
    const schedule = {}
    for (const t of baseState.trainees) {
      if (t.illnessDays === 0) schedule[t.id] = 'rest'
    }
    baseState.schedule = schedule

    const newState = processDay(baseState)
    expect(newState.day).toBe(baseState.day + 1)
  })

  it('should deduct daily costs', () => {
    const schedule = {}
    for (const t of baseState.trainees) {
      if (t.illnessDays === 0) schedule[t.id] = 'rest'
    }
    baseState.schedule = schedule

    const newState = processDay(baseState)
    expect(newState.money).toBeLessThan(baseState.money)
    expect(newState.totalExpenses).toBeGreaterThan(baseState.totalExpenses)
  })

  it('should process training activities and increase stats', () => {
    const trainee = baseState.trainees[0]
    trainee.fatigue = 0
    trainee.stress = 0
    const oldVocal = trainee.stats.vocal

    baseState.schedule = {}
    for (const t of baseState.trainees) {
      if (t.illnessDays === 0) baseState.schedule[t.id] = 'vocal'
    }

    const newState = processDay(baseState)
    const newTrainee = newState.trainees.find(t => t.id === trainee.id)
    expect(newTrainee.stats.vocal).toBeGreaterThan(oldVocal)
  })

  it('should clear schedule after processing', () => {
    baseState.schedule = {}
    for (const t of baseState.trainees) {
      if (t.illnessDays === 0) baseState.schedule[t.id] = 'vocal'
    }
    const newState = processDay(baseState)
    expect(newState.schedule).toEqual({})
  })

  it('should handle illness days correctly', () => {
    const trainee = baseState.trainees[0]
    trainee.illnessDays = 3
    trainee.fatigue = 80

    baseState.schedule = {}
    for (const t of baseState.trainees) {
      if (t.illnessDays === 0) baseState.schedule[t.id] = 'rest'
    }

    const newState = processDay(baseState)
    const newTrainee = newState.trainees.find(t => t.id === trainee.id)
    expect(newTrainee.illnessDays).toBe(2)
    expect(newTrainee.fatigue).toBeLessThan(80)
  })

  it('should force rest when fatigue is too high', () => {
    const trainee = baseState.trainees[0]
    trainee.fatigue = GAME_CONFIG.thresholds.fatigueCollapse + 5

    baseState.schedule = {}
    for (const t of baseState.trainees) {
      if (t.illnessDays === 0) baseState.schedule[t.id] = 'vocal'
    }

    const newState = processDay(baseState)
    const newTrainee = newState.trainees.find(t => t.id === trainee.id)
    expect(newTrainee.fatigue).toBeLessThan(trainee.fatigue)
  })
})

describe('gameLogic - debutGroup', () => {
  let state

  beforeEach(() => {
    state = createInitialGameState()
    for (const t of state.trainees) {
      for (const stat of GAME_CONFIG.stats) {
        t.stats[stat] = 100
      }
      t.fatigue = 0
      t.stress = 0
    }
  })

  it('should successfully debut a group with valid members', () => {
    const memberIds = state.trainees.slice(0, 3).map(t => t.id)
    const result = debutGroup(state, memberIds, 'TestGroup')
    expect(result.success).toBe(true)
    expect(result.state.groups.length).toBe(1)
    expect(result.state.groups[0].name).toBe('TestGroup')
    expect(result.state.groups[0].memberIds).toEqual(memberIds)
  })

  it('should fail when group size is invalid', () => {
    const memberIds = [state.trainees[0].id]
    const result = debutGroup(state, memberIds, 'TooSmall')
    expect(result.success).toBe(false)
    expect(result.message).toContain('出道人数')
  })

  it('should fail when trainee score is too low', () => {
    const weakTrainee = state.trainees[0]
    for (const stat of GAME_CONFIG.stats) {
      weakTrainee.stats[stat] = 10
    }
    const memberIds = state.trainees.slice(0, 3).map(t => t.id)
    const result = debutGroup(state, memberIds, 'WeakGroup')
    expect(result.success).toBe(false)
    expect(result.message).toContain('综合评分未达标')
  })

  it('should fail when trainee already debuted', () => {
    const memberIds = state.trainees.slice(0, 3).map(t => t.id)
    const firstResult = debutGroup(state, memberIds, 'FirstGroup')
    expect(firstResult.success).toBe(true)

    const newState = firstResult.state
    const newMemberIds = [memberIds[0], state.trainees[3].id, state.trainees[4].id]
    const secondResult = debutGroup(newState, newMemberIds, 'SecondGroup')
    expect(secondResult.success).toBe(false)
    expect(secondResult.message).toContain('无法出道')
  })
})

describe('gameLogic - releaseSingle', () => {
  let state

  beforeEach(() => {
    state = createInitialGameState()
    for (const t of state.trainees) {
      for (const stat of GAME_CONFIG.stats) {
        t.stats[stat] = 100
      }
    }
    const memberIds = state.trainees.slice(0, 3).map(t => t.id)
    const debutResult = debutGroup(state, memberIds, 'TestGroup')
    state = debutResult.state
    state.day = GAME_CONFIG.single.cooldownDays + 1
    state.money = 100000
    setMockRandom(0.5)
  })

  it('should successfully release a single', () => {
    const groupId = state.groups[0].id
    const oldMoney = state.money
    const oldFans = state.fans

    const result = releaseSingle(state, groupId)
    expect(result.success).toBe(true)
    expect(result.sales).toBeGreaterThan(0)
    expect(result.revenue).toBeGreaterThan(0)
    expect(result.state.money).toBeGreaterThan(oldMoney - GAME_CONFIG.single.creationCost)
    expect(result.state.fans).toBeGreaterThan(oldFans)
    expect(result.state.groups[0].singles.length).toBe(1)
  })

  it('should fail when group does not exist', () => {
    const result = releaseSingle(state, 'non-existent')
    expect(result.success).toBe(false)
    expect(result.message).toBe('组合不存在')
  })

  it('should fail when cooldown not met', () => {
    const groupId = state.groups[0].id
    const result1 = releaseSingle(state, groupId)
    expect(result1.success).toBe(true)

    const result2 = releaseSingle(result1.state, groupId)
    expect(result2.success).toBe(false)
    expect(result2.message).toContain('距上次发歌还需')
  })

  it('should fail when insufficient funds', () => {
    const groupId = state.groups[0].id
    state.lastSingleDay = {}
    state.day = 100
    state.money = 1000
    const result = releaseSingle(state, groupId)
    expect(result.success).toBe(false)
    expect(result.message).toBe('资金不足')
  })
})

describe('gameLogic - resolvePoachingEvent', () => {
  let state

  beforeEach(() => {
    state = createInitialGameState()
    state.pendingEvent = {
      type: 'poaching',
      target: state.trainees[0],
      successChance: 0.5,
      label: '挖角危机',
    }
    setMockRandom(0.1)
  })

  it('should keep trainee when paying', () => {
    const oldMoney = state.money
    const result = resolvePoachingEvent(state, true)
    expect(result.money).toBeLessThan(oldMoney)
    expect(result.trainees[0].status).toBe('trainee')
    expect(result.pendingEvent).toBeNull()
  })

  it('should handle poaching failure (trainee stays) when not paying', () => {
    setMockRandom(0.9)
    const result = resolvePoachingEvent(state, false)
    expect(result.trainees[0].status).toBe('trainee')
    expect(result.pendingEvent).toBeNull()
  })

  it('should handle poaching success (trainee leaves) when not paying', () => {
    state.trainees[0].poachResist = 0
    setMockRandom(0.1)
    const result = resolvePoachingEvent(state, false)
    expect(result.trainees[0].status).toBe('left')
    expect(result.pendingEvent).toBeNull()
  })
})

describe('gameLogic - getRatingResults', () => {
  it('should return sorted rating results', () => {
    const state = createInitialGameState()
    const results = getRatingResults(state)
    expect(results.length).toBe(state.trainees.length)
    for (let i = 0; i < results.length - 1; i++) {
      expect(results[i].score).toBeGreaterThanOrEqual(results[i + 1].score)
    }
  })
})
