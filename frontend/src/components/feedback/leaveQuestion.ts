// how the page with changes not saved asks (#662), for what leaves without navigating first, like Log out.
// stayed tells it the leave didn't happen after all, so it guards the page again
interface LeaveQuestion { ask: () => Promise<boolean>; stayed: () => void }
let question: LeaveQuestion | null = null;

export const setLeaveQuestion = (next: LeaveQuestion | null) => { question = next; };

// true when nothing is waiting to be saved, or the person chose to leave anyway
export const mayLeave = () => (question ? question.ask() : Promise.resolve(true));

// the person chose to leave but it failed (Log out didn't go through), so the page asks again next time
export const leaveFailed = () => question?.stayed();
