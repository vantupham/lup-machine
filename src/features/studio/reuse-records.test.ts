import { describe, expect, it } from 'vitest';
import { reuseUnchanged } from './reuse-records';

interface Row {
  readonly id: string;
  readonly split: string;
}

const sameSplit = (a: Row, b: Row) => a.split === b.split;

describe('reuseUnchanged', () => {
  it('keeps old objects for unchanged rows and takes new rows as-is', () => {
    const a = { id: 'a', split: 'train' };
    const b = { id: 'b', split: 'train' };
    const c = { id: 'c', split: 'test' };

    const result = reuseUnchanged([a, b], [{ ...a }, { ...b }, c], sameSplit);

    expect(result[0]).toBe(a);
    expect(result[1]).toBe(b);
    expect(result[2]).toBe(c);
  });

  it('replaces a row whose fields changed', () => {
    const a = { id: 'a', split: 'train' };
    const moved = { id: 'a', split: 'test' };

    const result = reuseUnchanged([a], [moved], sameSplit);

    expect(result[0]).toBe(moved);
  });

  it('returns the previous array when nothing changed', () => {
    const previous = [{ id: 'a', split: 'train' }, { id: 'b', split: 'test' }];

    const result = reuseUnchanged(previous, previous.map((r) => ({ ...r })), sameSplit);

    expect(result).toBe(previous);
  });

  it('returns a new array when a row was removed', () => {
    const previous = [{ id: 'a', split: 'train' }, { id: 'b', split: 'test' }];

    const result = reuseUnchanged(previous, [{ id: 'a', split: 'train' }], sameSplit);

    expect(result).not.toBe(previous);
    expect(result).toEqual([previous[0]]);
    expect(result[0]).toBe(previous[0]);
  });
});
