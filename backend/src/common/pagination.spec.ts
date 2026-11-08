import { BadRequestException } from '@nestjs/common';
import { MAX_PAGE_SIZE, parsePage } from './pagination';

describe('parsePage', () => {
  it('defaults to the first page', () => {
    expect(parsePage(undefined, undefined, 50)).toEqual({
      offset: 0,
      limit: 50,
    });
  });

  it('reads offset and limit', () => {
    expect(parsePage('100', '50', 50)).toEqual({ offset: 100, limit: 50 });
  });

  it.each([
    ['-1', '50'],
    ['abc', '50'],
    ['0', '0'],
    ['0', String(MAX_PAGE_SIZE + 1)],
    ['1.5', '50'],
  ])('refuses offset=%s limit=%s', (offset, limit) => {
    expect(() => parsePage(offset, limit, 50)).toThrow(BadRequestException);
  });
});
