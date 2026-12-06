import { problemSchema, type ErrorCode, type OrderTotals } from '@poke-life/contracts';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    readonly totals?: OrderTotals,
  ) {
    super(`${status} ${code}`);
    this.name = 'ApiError';
  }

  static unauthenticated(): ApiError {
    return new ApiError(401, 'UNAUTHENTICATED');
  }

  static async from(response: Response): Promise<ApiError> {
    const body: unknown = await response.json().catch(() => null);
    const problem = problemSchema.safeParse(body);
    if (!problem.success) return new ApiError(response.status, 'INTERNAL');
    return new ApiError(response.status, problem.data.code, problem.data.totals);
  }
}
