import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response } from 'express';

/** Превращает ошибки Prisma в аккуратные HTTP-ответы (не светим стек в прод). */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();

    switch (exception.code) {
      case 'P2002': // unique constraint
        return res.status(HttpStatus.CONFLICT).json({
          statusCode: 409,
          message: 'Запись с такими данными уже существует',
          fields: (exception.meta as any)?.target,
        });
      case 'P2025': // not found
        return res.status(HttpStatus.NOT_FOUND).json({
          statusCode: 404,
          message: 'Запись не найдена',
        });
      default:
        return res.status(HttpStatus.BAD_REQUEST).json({
          statusCode: 400,
          message: 'Ошибка запроса к базе данных',
          code: exception.code,
        });
    }
  }
}
