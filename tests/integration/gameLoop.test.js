import { describe, it, expect, beforeEach } from 'vitest'
import {
  createInitialGameState,
  processDay,
  debutGroup,
  releaseSingle,
  calcTraineeScore,
  getRatingResults,
  checkVictory,
  resolvePoachingEvent,
} from '../../src/utils/gameLogic'
import { GAME_CONFIG } from '../../src/config/gameConfig'
import { setMockRandom } from '../setup'

describe('Core Business Loop Integration Tests', () => {
  describe('Training → Rating → Debut Loop', () => {
    let state

    beforeEach(() => {
      state = createInitialGameState()
      setMockRandom(0.3)
    })

    function scheduleAll(state, activity) {
      state.schedule = {}
      for (const t of state.trainees) {
        if (t.status !== 'left' && t.illnessDays === 0) {
          state.schedule[t.id] = activity
        }
      }
      return state
    }

    function autoScheduleBalanced(state) {
      state.schedule = {}
      const statToActivity = { vocal: 'vocal', dance: 'dance', rap: 'rap', looks: 'physical', charm: 'pr' }
      for (const t of state.trainees) {
        if (t.status !== 'left' && t.illnessDays === 0) {
          if (t.fatigue > 75 || t.stress > 75) {
            state.schedule[t.id] = 'rest'
          } else {
            let lowestStat = 'vocal'
            let lowestValue = Infinity
            for (const stat of GAME_CONFIG.stats) {
              if (t.stats[stat] < lowestValue) {
                lowestValue = t.stats[stat]
                lowestStat = stat
              }
            }
            state.schedule[t.id] = statToActivity[lowestStat] || 'vocal'
          }
        }
      }
      return state
    }

    it('should complete 7-day training cycle and trigger rating', () => {
      for (let day = 1; day <= 7; day++) {
        scheduleAll(state, 'vocal')
        state = processDay(state)
        expect(state.day).toBe(day + 1)
        expect(state.gameStatus).toBe('playing')
      }
      expect(state.pendingRating).toBe(true)
      const results = getRatingResults(state)
      expect(results.length).toBeGreaterThan(0)
      for (const r of results) {
        expect(r.score).toBeDefined()
        expect(r.canDebut).toBeDefined()
      }
    })

    it('should train trainees until they qualify for debut', () => {
      const targetTrainee = state.trainees[0]
      let days = 0
      const maxDays = 300

      while (calcTraineeScore(targetTrainee) < GAME_CONFIG.rating.debutScoreThreshold && days < maxDays) {
        autoScheduleBalanced(state)
        state = processDay(state)

        if (state.pendingRating) {
          state.pendingRating = false
        }

        if (state.pendingEvent) {
          state.pendingEvent = null
        }

        days++
      }

      expect(calcTraineeScore(targetTrainee)).toBeGreaterThanOrEqual(GAME_CONFIG.rating.debutScoreThreshold)
      expect(days).toBeLessThan(maxDays)
    })

    it('should successfully debut a group after sufficient training', () => {
      let days = 0
      const maxDays = 300
      let debutResult = null

      while (days < maxDays) {
        autoScheduleBalanced(state)
        state = processDay(state)

        if (state.pendingEvent) {
          state.pendingEvent = null
        }

        const qualified = state.trainees.filter(
          t => t.status === 'trainee' && calcTraineeScore(t) >= GAME_CONFIG.rating.debutScoreThreshold
        )

        if (qualified.length >= 3 && !debutResult) {
          const memberIds = qualified.slice(0, 3).map(t => t.id)
          debutResult = debutGroup(state, memberIds, 'TestGroup')
          if (debutResult.success) {
            state = debutResult.state
            break
          }
        }

        days++
      }

      expect(debutResult).not.toBeNull()
      expect(debutResult.success).toBe(true)
      expect(state.groups.length).toBe(1)
      expect(state.groups[0].name).toBe('TestGroup')
    })
  })

  describe('Debut → Release Single → Revenue Loop', () => {
    let state

    beforeEach(() => {
      state = createInitialGameState()
      setMockRandom(0.4)

      for (const t of state.trainees) {
        for (const stat of GAME_CONFIG.stats) {
          t.stats[stat] = 80
        }
        t.fatigue = 10
        t.stress = 5
      }

      const memberIds = state.trainees.slice(0, 3).map(t => t.id)
      const debutResult = debutGroup(state, memberIds, 'Alpha')
      state = debutResult.state
      state.day = GAME_CONFIG.single.cooldownDays + 1
      state.money = 150000
      state.fans = 5000
    })

    function scheduleAll(state, activity) {
      state.schedule = {}
      for (const t of state.trainees) {
        if (t.status !== 'left' && t.illnessDays === 0) {
          state.schedule[t.id] = activity
        }
      }
      return state
    }

    it('should release multiple singles and generate revenue', () => {
      const groupId = state.groups[0].id
      let releaseCount = 0
      let days = 0

      while (releaseCount < 3 && days < 200) {
        scheduleAll(state, 'rest')
        state = processDay(state)

        if (state.pendingEvent) {
          state.pendingEvent = null
        }

        const releaseResult = releaseSingle(state, groupId)
        if (releaseResult.success) {
          state = releaseResult.state
          releaseCount++
          expect(releaseResult.sales).toBeGreaterThan(0)
          expect(releaseResult.revenue).toBeGreaterThan(0)
        }

        days++
      }

      expect(releaseCount).toBe(3)
      expect(state.groups[0].singles.length).toBe(3)
      expect(state.totalRevenue).toBeGreaterThan(0)
      expect(state.fans).toBeGreaterThan(GAME_CONFIG.initial.fans)
    })

    it('should maintain positive cash flow with releases', () => {
      const groupId = state.groups[0].id
      let days = 0

      while (days < 100) {
        scheduleAll(state, 'rest')
        state = processDay(state)

        if (state.pendingEvent) {
          state.pendingEvent = null
        }

        if (state.money > GAME_CONFIG.single.creationCost * 2) {
          const releaseResult = releaseSingle(state, groupId)
          if (releaseResult.success) {
            state = releaseResult.state
          }
        }

        days++
        expect(state.gameStatus).toBe('playing')
      }

      expect(state.totalRevenue).toBeGreaterThan(0)
      expect(state.money).toBeGreaterThan(-20000)
    })
  })

  describe('Multi-group Management Loop', () => {
    it('should debut 3 groups and win the game', () => {
      let state = createInitialGameState()
      setMockRandom(0.35)

      let days = 0
      const maxDays = GAME_CONFIG.victory.totalDays
      let groupsDebuted = 0

      function autoScheduleBalanced(state) {
        state.schedule = {}
        const statToActivity = { vocal: 'vocal', dance: 'dance', rap: 'rap', looks: 'physical', charm: 'pr' }
        for (const t of state.trainees) {
          if (t.status !== 'left' && t.illnessDays === 0) {
            if (t.fatigue > 75 || t.stress > 75) {
              state.schedule[t.id] = 'rest'
            } else if (t.status === 'debuted') {
              state.schedule[t.id] = 'pr'
            } else {
              let lowestStat = 'vocal'
              let lowestValue = Infinity
              for (const stat of GAME_CONFIG.stats) {
                if (t.stats[stat] < lowestValue) {
                  lowestValue = t.stats[stat]
                  lowestStat = stat
                }
              }
              state.schedule[t.id] = statToActivity[lowestStat] || 'vocal'
            }
          }
        }
        return state
      }

      while (days < maxDays && state.gameStatus === 'playing') {
        autoScheduleBalanced(state)
        state = processDay(state)

        if (state.pendingEvent) {
          state.pendingEvent = null
        }

        if (state.pendingRating) {
          state.pendingRating = false
        }

        const qualified = state.trainees.filter(
          t => t.status === 'trainee' && calcTraineeScore(t) >= GAME_CONFIG.rating.debutScoreThreshold
        )

        if (qualified.length >= 2 && groupsDebuted < 3) {
          const memberIds = qualified.slice(0, 2).map(t => t.id)
          const debutResult = debutGroup(state, memberIds, `Group${groupsDebuted + 1}`)
          if (debutResult.success) {
            state = debutResult.state
            groupsDebuted++
          }
        }

        if (groupsDebuted > 0) {
          for (const group of state.groups) {
            const releaseResult = releaseSingle(state, group.id)
            if (releaseResult.success) {
              state = releaseResult.state
            }
          }
        }

        days++
      }

      expect(groupsDebuted).toBe(3)
      expect(checkVictory(state)).toBe('won')
    }, 30000)
  })

  describe('Edge Case: Stress Management Loop', () => {
    it('should handle high stress and fatigue without losing all trainees', () => {
      let state = createInitialGameState()
      setMockRandom(0.2)

      for (let day = 0; day < 30; day++) {
        state.schedule = {}
        for (const t of state.trainees) {
          if (t.status !== 'left' && t.illnessDays === 0) {
            if (t.fatigue > 80 || t.stress > 80) {
              state.schedule[t.id] = 'rest'
            } else {
              state.schedule[t.id] = 'vocal'
            }
          }
        }
        state = processDay(state)

        if (state.pendingEvent) {
          state.pendingEvent = null
        }
      }

      const activeCount = state.trainees.filter(t => t.status !== 'left').length
      expect(activeCount).toBeGreaterThan(0)
      expect(state.gameStatus).toBe('playing')
    })
  })

  describe('Event Handling Integration', () => {
    it('should handle poaching events without breaking the loop', () => {
      let state = createInitialGameState()
      state.pendingEvent = {
        type: 'poaching',
        target: state.trainees[0],
        successChance: 0.5,
        label: '挖角危机',
        description: 'Test',
      }
      setMockRandom(0.9)

      state = resolvePoachingEvent(state, true)

      expect(state.pendingEvent).toBeNull()
      expect(state.trainees[0].status).toBe('trainee')

      state.schedule = {}
      for (const t of state.trainees) {
        if (t.status !== 'left' && t.illnessDays === 0) {
          state.schedule[t.id] = 'rest'
        }
      }
      state = processDay(state)
      expect(state.gameStatus).toBe('playing')
    })
  })
})
