import { describe, expect, it } from 'vitest';
import { calculateMasteryLevel, computeTopicPerformance } from '../src/services/analyticsService.js';

describe('analyticsService', () => {
  it('classifies Beginner for empty or low scores', () => {
    expect(calculateMasteryLevel([]).level).toBe('Beginner');
    expect(calculateMasteryLevel([45, 55]).level).toBe('Beginner');
  });

  it('classifies Medium for steady moderate scores', () => {
    const res = calculateMasteryLevel([60, 72, 78]);
    expect(res.level).toBe('Medium');
    expect(res.attemptCount).toBe(3);
  });

  it('classifies Expert for high, consistent scores across >= 3 attempts', () => {
    const res = calculateMasteryLevel([84, 90, 92, 95]);
    expect(res.level).toBe('Expert');
    expect(res.consistencyScore).toBeGreaterThan(90);
  });

  it('identifies weak topics below 70% accuracy', () => {
    const topics = computeTopicPerformance([
      { questionId: 1, topic: 'Deadlocks', selectedIndex: 0, correctIndex: 1, isCorrect: false },
      { questionId: 2, topic: 'Deadlocks', selectedIndex: 1, correctIndex: 1, isCorrect: true },
      { questionId: 3, topic: 'Indexing', selectedIndex: 2, correctIndex: 2, isCorrect: true },
      { questionId: 4, topic: 'Indexing', selectedIndex: 0, correctIndex: 0, isCorrect: true },
    ]);

    const deadlocks = topics.find((t) => t.topic === 'Deadlocks');
    const indexing = topics.find((t) => t.topic === 'Indexing');
    expect(deadlocks?.isWeak).toBe(true);
    expect(deadlocks?.accuracyPercent).toBe(50);
    expect(indexing?.isWeak).toBe(false);
    expect(indexing?.accuracyPercent).toBe(100);
  });
});
