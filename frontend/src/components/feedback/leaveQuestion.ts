// how a page with changes not saved asks (#662), for what leaves without navigating first, like Log out.
// stayed tells it the leave didn't happen after all, so it guards the page again
export interface LeaveQuestion { ask: () => Promise<boolean>; stayed: () => void }

// one per guard on screen, so a second guard or a remount never clears another one's question
const questions = new Set<LeaveQuestion>();

// returns how to take it back, which only removes this guard's own question
export function addLeaveQuestion(question: LeaveQuestion) {
  questions.add(question);
  return () => { questions.delete(question); };
}

// true when nothing is waiting to be saved, or the person chose to leave every guarded page anyway
export async function mayLeave() {
  for (const question of [...questions]) {
    if (!(await question.ask())) return false;
  }
  return true;
}

// the person chose to leave but it failed (Log out didn't go through), so the pages ask again next time
export const leaveFailed = () => questions.forEach(question => question.stayed());
