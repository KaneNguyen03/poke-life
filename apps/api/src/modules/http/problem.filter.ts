import { randomUUID } from 'node:crypto';
import type { ServerResponse } from 'node:http';
import {
  Catch,
  HttpException,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import {
  ERRORS,
  PROBLEM_CONTENT_TYPE,
  problemType,
  type ErrorCode,
  type Problem,
} from '@poke-life/contracts';
import { AppError } from '../../common/app-error.js';

const CODE_BY_STATUS: Partial<Record<number, ErrorCode>> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHENTICATED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  413: 'PAYLOAD_TOO_LARGE',
  429: 'RATE_LIMITED',
  503: 'UNAVAILABLE',
};

/**
 * Fixed text for errors that did not come from our own code (Nest, body-parser). Their messages
 * can echo the request or name internals (`Unexpected token 'n', "null" is not valid JSON`), so
 * none of it reaches the client.
 */
const FIXED_DETAIL: Partial<Record<ErrorCode, string>> = {
  BAD_REQUEST: 'The request could not be read.',
  UNAUTHENTICATED: 'Sign in to use this route.',
  FORBIDDEN: 'You may not use this route.',
  NOT_FOUND: 'No route matches this request.',
  PAYLOAD_TOO_LARGE: 'The request body is too large.',
  RATE_LIMITED: 'Too many requests.',
  UNAVAILABLE: 'The service is unavailable.',
};

/** Errors that body-parser passes on, for a malformed or oversized body. */
interface ParserError {
  type: string;
  status: number;
}

function isParserError(error: unknown): error is ParserError {
  return (
    error instanceof Error &&
    typeof (error as Partial<ParserError>).type === 'string' &&
    typeof (error as Partial<ParserError>).status === 'number'
  );
}

/** Turns any thrown value into RFC 9457 problem details, plus the headers to send. */
export function toProblem(
  error: unknown,
  traceId: string,
): { problem: Problem; headers: Record<string, string> } {
  let code: ErrorCode = 'INTERNAL';
  let detail = 'An unexpected error occurred.';
  let status: number = ERRORS.INTERNAL.status;
  let headers: Record<string, string> = {};
  let errors: Problem['errors'];
  let totals: Problem['totals'];

  if (error instanceof AppError) {
    ({ code, detail, status } = error);
    errors = error.options.errors;
    totals = error.options.totals;
    headers = error.options.headers ?? {};
  } else if (error instanceof HttpException || isParserError(error)) {
    const httpStatus = error instanceof HttpException ? error.getStatus() : error.status;
    // An unknown 4xx becomes a plain 400, so the code and the status always agree with ERRORS.
    const mapped = CODE_BY_STATUS[httpStatus] ?? (httpStatus < 500 ? 'BAD_REQUEST' : undefined);
    if (mapped) {
      code = mapped;
      status = ERRORS[mapped].status;
      detail = FIXED_DETAIL[mapped] ?? detail;
    }
  }

  const problem: Problem = {
    type: problemType(code),
    title: ERRORS[code].title,
    status,
    code,
    detail,
    ...(errors ? { errors } : {}),
    ...(totals ? { totals } : {}),
    traceId,
  };
  return { problem, headers };
}

/** The one error format of the API (design §6.1). Unexpected errors are logged with their trace id. */
@Catch()
export class ProblemFilter implements ExceptionFilter {
  private readonly logger = new Logger('ProblemFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const traceId = randomUUID();
    const { problem, headers } = toProblem(exception, traceId);
    if (problem.code === 'INTERNAL')
      this.logger.error(
        `traceId=${traceId}`,
        exception instanceof Error ? exception.stack : String(exception),
      );

    const response = host.switchToHttp().getResponse<ServerResponse>();
    if (response.headersSent) {
      response.end();
      return;
    }
    response.statusCode = problem.status;
    for (const [name, value] of Object.entries(headers)) response.setHeader(name, value);
    response.setHeader('Content-Type', `${PROBLEM_CONTENT_TYPE}; charset=utf-8`);
    response.end(JSON.stringify(problem));
  }
}
