import { env } from '../config/env.js';
import { supabase } from '../config/supabase.js';
import { evaluateInterview } from './gemini.service.js';
import { unwrap } from '../utils/db.js';

// Scores a session's answers with the AI, stores the scorecard and marks the session completed.
// Used by "Submit" (feedbacks.controller.js) and by the automatic sweep when time runs out (lifecycle.service.js).
// Throws an ApiError 409 if a scorecard already exists (someone else finished it first).
export async function completeWithFeedback(row, answers) {
  // Save the answers first: if the AI call fails, nothing typed is lost and it can be retried.
  unwrap(await supabase.from('interviews').update({ answers }).eq('id', row.id));

  const items = row.questions.map((q, index) => ({ index, prompt: q.prompt, topic: q.topic, answer: (answers[index] ?? '').trim() }));
  const evaluation = await evaluateInterview({ category: row.category, difficulty: row.difficulty, items });

  const saved = unwrap(
    await supabase
      .from('feedbacks')
      .insert({
        interview_id: row.id,
        user_id: row.user_id,
        overall_score: evaluation.overallScore,
        result: evaluation,
        model: env.GEMINI_MOCK ? 'mock-fixture' : env.GEMINI_MODEL,
      })
      .select()
      .single(),
    { conflict: 'Feedback for this session already exists.' },
  );
  unwrap(await supabase.from('interviews').update({ status: 'completed', submitted_at: new Date().toISOString() }).eq('id', row.id));
  return saved;
}
