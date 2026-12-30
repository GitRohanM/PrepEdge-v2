'use client';

import { createContext, useContext } from 'react';
import { useRouter } from 'next/navigation';
import { practiceRole } from '@/lib/practice/practice-roles';

// A one-use request lives only in this dashboard layout. Refreshes and shared
// interview URLs can never spend an interview credit.
export const InterviewRequest = createContext(null);

export function usePracticeRound() {
  const request = useContext(InterviewRequest);
  const router = useRouter();

  return ({ role, difficulty, questionType, totalQuestions }, skill) => {
    request.current = {
      settings: {
        role: practiceRole(role) || 'Full Stack Developer',
        difficulty: difficulty || 'Mixed',
        questionType: questionType || 'Mixed',
        count: totalQuestions || 5,
        answerMode: 'text',
      },
      skill,
    };
    router.push('/dashboard/interview');
  };
}
