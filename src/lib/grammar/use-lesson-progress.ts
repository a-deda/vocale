import { useGrammar } from '@/components/GrammarProvider';
import { exercisesFor, lessonExercises } from './lessons';
import type { Lesson } from './lessons';
import { isFixed } from './session';

/** Zoveel van je lesfouten zit er inmiddels vast. */
export function useLessonProgress() {
  const { history } = useGrammar();
  return (lesson: Lesson) => {
    const exercises = lessonExercises(lesson);
    const parts = [...lesson.errors, ...lesson.avoided].map(x => ({ key: x.key, items: exercisesFor(exercises, x.key) }))
      .filter(p => p.items.length > 0);
    const fixed = new Set(parts.filter(p => p.items.every(e => isFixed(history, e.id))).map(p => p.key));
    return { total: parts.length, fixed: fixed.size, isFixed: (key: string) => fixed.has(key), canPractise: (key: string) => parts.some(p => p.key === key) };
  };
}
