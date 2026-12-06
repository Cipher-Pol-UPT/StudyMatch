import { describe, expect, it } from 'vitest';
import { STATUS_TONES } from '../src/studymatch-ui/blocks/auth/statusTones';
import { READABILITY_RULES } from '../src/studymatch-ui/themes/themes';

describe('status screen tones', () => {
  it.each(Object.entries(STATUS_TONES))('the %s icon is a colour the themes keep readable on its box (#651)', (_, [background, icon]) => {
    const kept = READABILITY_RULES.some(rule => rule.text === icon && rule.on.includes(background));

    expect(kept).toBe(true);
  });
});
