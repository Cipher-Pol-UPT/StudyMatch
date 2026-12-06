import { describe, expect, it, vi } from 'vitest';
import { addLeaveQuestion, leaveFailed, mayLeave } from '../src/components/feedback/leaveQuestion';

// each guard on screen has its own question (#662)
describe('leave question', () => {
  it("a guard's removal only takes back its own question, so another one still asks", async () => {
    const first = { ask: vi.fn(async () => true), stayed: vi.fn() };
    const second = { ask: vi.fn(async () => false), stayed: vi.fn() };
    const removeFirst = addLeaveQuestion(first);
    const removeSecond = addLeaveQuestion(second);

    removeFirst();
    await expect(mayLeave()).resolves.toBe(false);
    expect(first.ask).not.toHaveBeenCalled();
    removeSecond();
    await expect(mayLeave()).resolves.toBe(true);
  });

  it('asks every guard in turn and stops at the first Stay, and a failed leave reaches them all', async () => {
    const stays = { ask: vi.fn(async () => false), stayed: vi.fn() };
    const leaves = { ask: vi.fn(async () => true), stayed: vi.fn() };
    const removeLeaves = addLeaveQuestion(leaves);
    const removeStays = addLeaveQuestion(stays);

    await expect(mayLeave()).resolves.toBe(false);
    expect(leaves.ask).toHaveBeenCalledOnce();
    expect(stays.ask).toHaveBeenCalledOnce();
    leaveFailed();
    expect([leaves.stayed, stays.stayed].every(stayed => stayed.mock.calls.length === 1)).toBe(true);
    removeLeaves();
    removeStays();
  });
});
