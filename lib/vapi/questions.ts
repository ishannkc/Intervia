export const parseQuestions = (raw: string): string[] => {
  const cleaned = raw.trim();

  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1] : cleaned).trim();

  const attempts: string[] = [candidate];

  const arrayMatch = candidate.match(/\[[\s\S]*\]/);
  if (arrayMatch) attempts.push(arrayMatch[0]);

  for (const attempt of attempts) {
    try {
      const parsed = JSON.parse(attempt);
      const questions = Array.isArray(parsed) ? parsed : parsed?.questions;

      if (Array.isArray(questions) && questions.length > 0) {
        return questions.map((q) => String(q).trim()).filter(Boolean);
      }
    } catch {
      // Try the next extraction strategy
    }
  }

  const quoted = (candidate.match(/"([^"]+)"/g) ?? []).map((q) =>
    q.slice(1, -1),
  );
  if (quoted.length > 0) return quoted;

  throw new Error('Model did not return a valid questions array');
};
