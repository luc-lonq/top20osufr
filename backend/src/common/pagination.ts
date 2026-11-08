import { BadRequestException } from '@nestjs/common';

export const MAX_PAGE_SIZE = 100;

// Reads ?offset=&limit= for a paginated list.
export function parsePage(
  offset: string | undefined,
  limit: string | undefined,
  defaultLimit: number,
): { offset: number; limit: number } {
  const page = {
    offset: offset === undefined ? 0 : Number(offset),
    limit: limit === undefined ? defaultLimit : Number(limit),
  };
  if (
    !Number.isInteger(page.offset) ||
    page.offset < 0 ||
    !Number.isInteger(page.limit) ||
    page.limit < 1 ||
    page.limit > MAX_PAGE_SIZE
  ) {
    throw new BadRequestException(
      `offset must be >= 0 and limit between 1 and ${MAX_PAGE_SIZE}`,
    );
  }
  return page;
}
