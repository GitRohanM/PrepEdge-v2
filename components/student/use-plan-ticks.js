import { useRef, useState } from 'react';
import { sendJson } from '@/lib/send-json';
import { taskId } from '@/lib/practice/student-progress';

/**
 * Which tasks of a study plan are ticked. A tick shows at once, and goes back if it couldn't be saved.
 * A plan that was loaded again brings its own ticks.
 */
export function usePlanTicks(plan) {
  const [from, setFrom] = useState(plan);
  const [done, setDone] = useState(() => new Set(plan?.done));
  const [error, setError] = useState('');
  const saving = useRef(new Set());

  if (from !== plan) {
    setFrom(plan);
    setDone(new Set(plan?.done));
  }

  const mark = (id, ticked) => setDone(now => {
    const next = new Set(now);
    if (ticked) next.add(id);
    else next.delete(id);
    return next;
  });

  async function tick(day, task, text, ticked) {
    const id = taskId(day, task);
    if (saving.current.has(id)) return; // two quick clicks could arrive in the wrong order
    saving.current.add(id);
    setError('');
    mark(id, ticked);
    try {
      await sendJson('/api/users/study-plan', 'PUT', { day, task, text, done: ticked });
    } catch (problem) {
      mark(id, !ticked);
      setError(problem.message);
    }
    saving.current.delete(id);
  }
  return { isDone: (day, task) => done.has(taskId(day, task)), count: done.size, tick, error };
}
