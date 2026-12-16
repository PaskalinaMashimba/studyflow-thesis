export type MasteryLevel = 'Beginner' | 'Medium' | 'Expert';

export interface AnswerDetail {
  questionId: number;
  topic: string;
  selectedIndex: number;
  correctIndex: number;
  isCorrect: boolean;
}

export interface TopicStat {
  topic: string;
  correct: number;
  total: number;
  accuracyPercent: number;
  isWeak: boolean;
}

export interface MasteryAssessment {
  level: MasteryLevel;
  averageScore: number;
  recentAverageScore: number;
  attemptCount: number;
  consistencyScore: number;
  rationale: string;
}

/**
 * Computes per-topic accuracy and identifies weak topics (< 70% accuracy)
 * across one or more quiz attempts.
 */
export function computeTopicPerformance(allAnswers: AnswerDetail[]): TopicStat[] {
  const map = new Map<string, { correct: number; total: number }>();

  for (const ans of allAnswers) {
    const key = (ans.topic || 'General').trim();
    const entry = map.get(key) ?? { correct: 0, total: 0 };
    entry.total += 1;
    if (ans.isCorrect) entry.correct += 1;
    map.set(key, entry);
  }

  return [...map.entries()]
    .map(([topic, { correct, total }]) => {
      const accuracyPercent = Math.round((correct / Math.max(1, total)) * 1000) / 10;
      return {
        topic,
        correct,
        total,
        accuracyPercent,
        isWeak: accuracyPercent < 70,
      };
    })
    .sort((a, b) => a.accuracyPercent - b.accuracyPercent || b.total - a.total);
}

/**
 * Calculates a student's mastery level per course (Slide 11: Beginner / Medium / Expert)
 * from chronological quiz score percentages, rewarding both high scores and consistency.
 *
 * Criteria:
 * - Expert: >= 3 attempts, recent (last 3) avg >= 85%, overall avg >= 80%, stdDev <= 12
 * - Medium: >= 2 attempts, recent (last 3) avg >= 65% (or 1 attempt >= 75%)
 * - Beginner: otherwise (new course or low/inconsistent scores)
 */
export function calculateMasteryLevel(scoresChronological: number[]): MasteryAssessment {
  const count = scoresChronological.length;
  if (count === 0) {
    return {
      level: 'Beginner',
      averageScore: 0,
      recentAverageScore: 0,
      attemptCount: 0,
      consistencyScore: 0,
      rationale: 'No quiz attempts recorded yet.',
    };
  }

  const avg = scoresChronological.reduce((a, b) => a + b, 0) / count;
  const recentWindow = scoresChronological.slice(-3);
  const recentAvg = recentWindow.reduce((a, b) => a + b, 0) / recentWindow.length;

  const variance =
    recentWindow.reduce((acc, s) => acc + Math.pow(s - recentAvg, 2), 0) / recentWindow.length;
  const stdDev = Math.sqrt(variance);
  const consistencyScore = Math.max(0, Math.round(100 - stdDev));

  const roundedAvg = Math.round(avg * 10) / 10;
  const roundedRecent = Math.round(recentAvg * 10) / 10;

  if (count >= 3 && recentAvg >= 85 && avg >= 80 && stdDev <= 12) {
    return {
      level: 'Expert',
      averageScore: roundedAvg,
      recentAverageScore: roundedRecent,
      attemptCount: count,
      consistencyScore,
      rationale: `High, consistent recent performance (${roundedRecent}% across last ${recentWindow.length} attempts).`,
    };
  }

  if ((count >= 2 && recentAvg >= 65) || (count === 1 && avg >= 75)) {
    return {
      level: 'Medium',
      averageScore: roundedAvg,
      recentAverageScore: roundedRecent,
      attemptCount: count,
      consistencyScore,
      rationale: `Steady quiz performance (${roundedRecent}% recent average). Complete 3+ attempts at ≥85% consistently to reach Expert.`,
    };
  }

  return {
    level: 'Beginner',
    averageScore: roundedAvg,
    recentAverageScore: roundedRecent,
    attemptCount: count,
    consistencyScore,
    rationale: `Building foundational mastery (${roundedRecent}% recent average). Focus on flagged weak topics to advance to Medium.`,
  };
}
