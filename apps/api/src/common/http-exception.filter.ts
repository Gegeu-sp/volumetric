import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';

export interface StandardizedErrorResponse {
  statusCode: number;
  code: string;
  message: string;
  details?: string[];
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const res = exception.getResponse();

      if (typeof res === 'object' && res !== null) {
        const obj = res as Record<string, unknown>;
        const message = Array.isArray(obj.message)
          ? obj.message.join('; ')
          : typeof obj.message === 'string'
            ? obj.message
            : exception.message;
        const details = Array.isArray(obj.details)
          ? (obj.details as string[])
          : Array.isArray(obj.message)
            ? (obj.message as string[])
            : undefined;
        const code =
          typeof obj.code === 'string'
            ? obj.code
            : `HTTP_${status}`;

        const payload: StandardizedErrorResponse = {
          statusCode: status,
          code,
          message,
          ...(details ? { details } : {}),
        };
        response.status(status).json(payload);
        return;
      }

      response.status(status).json({
        statusCode: status,
        code: `HTTP_${status}`,
        message: typeof res === 'string' ? res : exception.message,
      } satisfies StandardizedErrorResponse);
      return;
    }

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Erro interno inesperado no servidor.',
    } satisfies StandardizedErrorResponse);
  }
}
