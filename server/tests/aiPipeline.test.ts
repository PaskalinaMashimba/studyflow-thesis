import { describe, expect, it } from 'vitest';
import {
  executeWithSchemaValidationAndRetry,
  extractJsonFromModelText,
  generateQuizFromMaterial,
  generateStructuredSummary,
  summaryOutputSchema,
} from '../src/services/aiProvider.js';

describe('AI processing pipeline & validation', () => {
  it('extracts JSON wrapped in markdown code fences', () => {
    const wrapped = 'Here is your output:\n```json\n{"hello": "world", "n": 42}\n```';
    expect(extractJsonFromModelText(wrapped)).toEqual({ hello: 'world', n: 42 });
  });

  it('retries once and succeeds when the first response is malformed JSON', async () => {
    let calls = 0;
    const { data, retryCount } = await executeWithSchemaValidationAndRetry(
      summaryOutputSchema,
      async (repairHint) => {
        calls++;
        if (calls === 1) {
          return '{"title": "Broken", "overview": "Too short"}';
        }
        expect(repairHint).toContain('Schema validation errors');
        return JSON.stringify({
          title: 'Valid Summary Title',
          overview: 'A comprehensive overview describing relational database indexing and normalization in detail.',
          key_concepts: [
            { term: '3NF', definition: 'Removes transitive dependencies from relational tables.' },
            { term: 'B-Tree', definition: 'Balanced search index used by PostgreSQL.' },
          ],
          sections: [{ heading: 'Core Topics', bullets: ['Normalization improves relational data integrity.'] }],
          study_tips: ['Work through concrete decomposition exercises.'],
        });
      },
      1
    );

    expect(retryCount).toBe(1);
    expect(data.title).toBe('Valid Summary Title');
  });

  it('generates valid structured summaries and quizzes via local fallback when no API key is set', async () => {
    const sampleText = `
      Relational databases organize data into tables governed by primary and foreign keys.
      Normalization from 1NF through BCNF eliminates redundant storage and prevents update anomalies.
      B-Tree indexes maintain sorted keys to execute equality and range lookups in logarithmic time.
      Write-Ahead Logging guarantees transaction durability and atomicity after unexpected system restarts.
      Multi-Version Concurrency Control ensures readers never block concurrent write transactions.
    `;

    const { summary, meta: sumMeta } = await generateStructuredSummary('Database Lecture', sampleText);
    expect(summary.key_concepts.length).toBeGreaterThanOrEqual(2);
    expect(summary.sections.length).toBeGreaterThanOrEqual(1);
    expect(sumMeta.chunkCount).toBe(1);

    const { quiz, meta: quizMeta } = await generateQuizFromMaterial('Database Lecture', sampleText, 4, 'medium');
    expect(quiz.questions.length).toBeGreaterThanOrEqual(3);
    expect(quiz.questions[0].options).toHaveLength(4);
    expect(quizMeta.provider).toBe('extractive-fallback');
  });
});
