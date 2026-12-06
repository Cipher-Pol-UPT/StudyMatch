// how the page with changes not saved asks (#662), for what leaves without navigating first, like Log out
let question: (() => Promise<boolean>) | null = null;

export const setLeaveQuestion = (next: (() => Promise<boolean>) | null) => { question = next; };

// true when nothing is waiting to be saved, or the person chose to leave anyway
export const mayLeave = () => (question ? question() : Promise.resolve(true));
