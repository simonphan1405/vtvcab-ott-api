import { Catch, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const { httpAdapter } = this.adapterHost;
    const response: unknown = host.switchToHttp().getResponse();

    if (httpAdapter.isHeadersSent(response)) {
      httpAdapter.end(response);
      return;
    }

    const statusCode =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    const code = HttpStatus[statusCode] ?? 'HTTP_ERROR';

    if (statusCode >= 500) {
      this.logger.error(
        'Yêu cầu HTTP gặp lỗi máy chủ',
        exception instanceof Error ? exception.stack : undefined,
      );
      httpAdapter.reply(
        response,
        { statusCode, code, message: 'Internal server error' },
        statusCode,
      );
      return;
    }

    const payload =
      exception instanceof HttpException ? exception.getResponse() : undefined;
    const message =
      typeof payload === 'object' && 'message' in payload
        ? payload.message
        : payload;
    const body = Array.isArray(message)
      ? {
          statusCode,
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details: message,
        }
      : {
          statusCode,
          code,
          message: typeof message === 'string' ? message : code,
        };
    httpAdapter.reply(response, body, statusCode);
  }
}
