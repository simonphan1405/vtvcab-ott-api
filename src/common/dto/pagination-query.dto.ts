import { Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import type { TransformFnParams } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_LIMIT = 20;

export function queryInteger({ value }: TransformFnParams): unknown {
  return typeof value === 'string' && /^\d+$/.test(value)
    ? Number(value)
    : (value as unknown);
}

export class PaginationQueryDto {
  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    maximum: 2_147_483_647,
    default: DEFAULT_PAGE,
  })
  @Transform(queryInteger)
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  page = DEFAULT_PAGE;

  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    maximum: 100,
    default: DEFAULT_PAGE_LIMIT,
  })
  @Transform(queryInteger)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = DEFAULT_PAGE_LIMIT;
}
