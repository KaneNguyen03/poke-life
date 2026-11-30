import { problemSchema, type ErrorCode } from '@poke-life/contracts';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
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
    return new ApiError(response.status, problem.success ? problem.data.code : 'INTERNAL');
  }
}
