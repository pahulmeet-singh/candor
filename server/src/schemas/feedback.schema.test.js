import { describe, expect, it } from 'vitest';
import { evaluationSchema } from './feedback.schema.js';

const base = {
  scores: { technicalAccuracy: 1, depth: 0, problemSolving: 0, communication: 2, structure: 1 },
  summary: 'The answers were one word each, so there was very little to assess.',
  strengths: [],
  weaknesses: ['Every answer was a single word.'],
  recommendations: ['Answer each question in 4 to 8 sentences.'],
  perQuestion: [{ index: 0, score: 0, feedback: 'No real answer.', betterAnswer: 'A closure is ...' }],
};

describe('evaluationSchema', () => {
  it('accepts a scorecard with no strengths (very weak answers), so it can still be saved and shown', () => {
    expect(evaluationSchema.safeParse(base).success).toBe(true);
  });

  it('still requires weaknesses and recommendations', () => {
    expect(evaluationSchema.safeParse({ ...base, weaknesses: [] }).success).toBe(false);
    expect(evaluationSchema.safeParse({ ...base, recommendations: [] }).success).toBe(false);
  });
});
