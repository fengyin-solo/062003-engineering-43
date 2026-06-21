import { describe, it, expect } from 'vitest'
import { GAME_CONFIG } from '../../src/config/gameConfig'

describe('gameConfig validation', () => {
  describe('Victory conditions', () => {
    it('should have valid victory conditions', () => {
      expect(GAME_CONFIG.victory.targetGroups).toBeGreaterThan(0)
      expect(GAME_CONFIG.victory.totalDays).toBeGreaterThan(0)
      expect(typeof GAME_CONFIG.victory.requirePositiveProfit).toBe('boolean')
    })
  })

  describe('Initial resources', () => {
    it('should have sufficient initial money', () => {
      const dailyCost = GAME_CONFIG.dailyCosts.baseOperatingCost +
        GAME_CONFIG.initial.traineeCount * GAME_CONFIG.dailyCosts.perTraineeCost
      const daysCanSurvive = GAME_CONFIG.initial.money / dailyCost
      expect(daysCanSurvive).toBeGreaterThan(30)
    })

    it('should have valid trainee count', () => {
      expect(GAME_CONFIG.initial.traineeCount).toBeGreaterThanOrEqual(GAME_CONFIG.rating.minGroupSize)
      expect(GAME_CONFIG.initial.statMin).toBeLessThan(GAME_CONFIG.initial.statMax)
    })
  })

  describe('Stats configuration', () => {
    it('should have consistent stats and labels', () => {
      expect(GAME_CONFIG.stats.length).toBe(Object.keys(GAME_CONFIG.statLabels).length)
      for (const stat of GAME_CONFIG.stats) {
        expect(GAME_CONFIG.statLabels[stat]).toBeDefined()
      }
    })

    it('should have score weights that sum to ~1.0', () => {
      const sum = Object.values(GAME_CONFIG.rating.scoreWeights).reduce((s, w) => s + w, 0)
      expect(sum).toBeCloseTo(1.0, 5)
    })
  })

  describe('Activities configuration', () => {
    it('should have valid activity definitions', () => {
      const activities = Object.values(GAME_CONFIG.activities)
      expect(activities.length).toBeGreaterThan(0)

      for (const activity of activities) {
        expect(activity.label).toBeDefined()
        expect(activity.icon).toBeDefined()
        expect(activity.moneyCost).toBeGreaterThanOrEqual(0)
        expect(typeof activity.requiresTraining).toBe('boolean')
      }
    })

    it('should have rest activity that reduces fatigue', () => {
      const rest = GAME_CONFIG.activities.rest
      expect(rest.fatigue[0]).toBeLessThan(0)
      expect(rest.fatigue[1]).toBeLessThan(0)
      expect(rest.stress[0]).toBeLessThanOrEqual(0)
    })

    it('should have training activities that increase stats', () => {
      const trainingActivities = ['vocal', 'dance', 'rap', 'physical']
      for (const key of trainingActivities) {
        const activity = GAME_CONFIG.activities[key]
        expect(Object.keys(activity.statGain).length).toBeGreaterThan(0)
        for (const range of Object.values(activity.statGain)) {
          expect(range[0]).toBeGreaterThan(0)
        }
      }
    })
  })

  describe('Thresholds', () => {
    it('should have logical threshold ordering', () => {
      expect(GAME_CONFIG.thresholds.fatigueExhausted).toBeLessThan(GAME_CONFIG.thresholds.fatigueCollapse)
      expect(GAME_CONFIG.thresholds.stressHigh).toBeLessThan(GAME_CONFIG.thresholds.stressBreakdown)
      expect(GAME_CONFIG.thresholds.statCap).toBe(100)
    })

    it('should have valid debut threshold', () => {
      const maxPossibleScore = 100 * (0.22 + 0.22 + 0.16 + 0.2 + 0.2)
      const minInitialScore = GAME_CONFIG.initial.statMin
      expect(GAME_CONFIG.rating.debutScoreThreshold).toBeLessThan(maxPossibleScore)
      expect(GAME_CONFIG.rating.debutScoreThreshold).toBeGreaterThan(minInitialScore)
    })
  })

  describe('Daily costs', () => {
    it('should have positive costs', () => {
      expect(GAME_CONFIG.dailyCosts.baseOperatingCost).toBeGreaterThan(0)
      expect(GAME_CONFIG.dailyCosts.perTraineeCost).toBeGreaterThan(0)
      expect(GAME_CONFIG.dailyCosts.perDebutedCost).toBeGreaterThan(GAME_CONFIG.dailyCosts.perTraineeCost)
      expect(GAME_CONFIG.dailyCosts.perGroupCost).toBeGreaterThan(0)
    })
  })

  describe('Single release', () => {
    it('should have valid single configuration', () => {
      expect(GAME_CONFIG.single.creationCost).toBeGreaterThan(0)
      expect(GAME_CONFIG.single.baseSales).toBeGreaterThan(0)
      expect(GAME_CONFIG.single.revenuePerSale).toBeGreaterThan(0)
      expect(GAME_CONFIG.single.cooldownDays).toBeGreaterThan(0)
    })

    it('should have weights that sum to ~1.0', () => {
      const sum = GAME_CONFIG.single.statWeight + GAME_CONFIG.single.fansWeight + GAME_CONFIG.single.charmWeight
      expect(sum).toBeCloseTo(1.0, 5)
    })
  })

  describe('Relationships', () => {
    it('should have valid relationship bounds', () => {
      expect(GAME_CONFIG.relationships.min).toBeLessThan(0)
      expect(GAME_CONFIG.relationships.max).toBeGreaterThan(0)
      expect(GAME_CONFIG.relationships.synergyThreshold).toBeGreaterThan(0)
      expect(GAME_CONFIG.relationships.competitionThreshold).toBeLessThan(0)
    })
  })

  describe('Events', () => {
    it('should have valid event configuration', () => {
      expect(GAME_CONFIG.events.dailyChance).toBeGreaterThan(0)
      expect(GAME_CONFIG.events.dailyChance).toBeLessThan(1)
      expect(Object.keys(GAME_CONFIG.events.types).length).toBeGreaterThan(0)
    })

    it('should have poaching event with success chance', () => {
      const poaching = GAME_CONFIG.events.types.poaching
      expect(poaching).toBeDefined()
      expect(poaching.successChance).toBeGreaterThan(0)
      expect(poaching.successChance).toBeLessThan(1)
    })
  })

  describe('Rating configuration', () => {
    it('should have valid group size limits', () => {
      expect(GAME_CONFIG.rating.minGroupSize).toBeGreaterThan(0)
      expect(GAME_CONFIG.rating.maxGroupSize).toBeGreaterThanOrEqual(GAME_CONFIG.rating.minGroupSize)
      expect(GAME_CONFIG.rating.interval).toBeGreaterThan(0)
    })
  })

  describe('Game balance checks', () => {
    it('should be possible to earn enough money to sustain operations', () => {
      const dailyCost = GAME_CONFIG.dailyCosts.baseOperatingCost +
        GAME_CONFIG.initial.traineeCount * GAME_CONFIG.dailyCosts.perTraineeCost

      const estimatedSingleRevenue = GAME_CONFIG.single.baseSales * GAME_CONFIG.single.revenuePerSale
      const daysPerSingle = GAME_CONFIG.single.cooldownDays
      const dailyRevenuePotential = estimatedSingleRevenue / daysPerSingle

      expect(dailyRevenuePotential).toBeGreaterThan(dailyCost * 0.5)
    })

    it('should allow enough time to achieve victory', () => {
      const groupsNeeded = GAME_CONFIG.victory.targetGroups
      const minMembersPerGroup = GAME_CONFIG.rating.minGroupSize
      const totalTraineesNeeded = groupsNeeded * minMembersPerGroup
      expect(GAME_CONFIG.initial.traineeCount).toBeGreaterThanOrEqual(minMembersPerGroup)

      const daysNeededPerGroup = 100
      expect(GAME_CONFIG.victory.totalDays).toBeGreaterThan(groupsNeeded * daysNeededPerGroup)
    })
  })
})
