import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, throwError } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { PrismaService } from '../prisma/prisma.service';

/**
 * 管理端写操作审计：所有 POST/PUT/PATCH/DELETE 落到 operation_logs。
 * 日志写入失败绝不影响业务响应。
 */
@Injectable()
export class OperationLogInterceptor implements NestInterceptor {
  constructor(private readonly prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest();
    const method = String(req.method || '').toUpperCase();
    const path = String(req.originalUrl || req.url || '');
    const shouldLog =
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) &&
      !path.includes('/auth/login') &&
      !path.includes('/auth/refresh');

    if (!shouldLog) return next.handle();

    return next.handle().pipe(
      tap(() => this.write(req, method, path, true)),
      catchError((err) => {
        this.write(req, method, path, false, err?.message);
        return throwError(() => err);
      }),
    );
  }

  private write(req: any, method: string, path: string, success: boolean, error?: string) {
    try {
      const user = req.user;
      const cleanPath = path.split('?')[0].replace(/^\/api/, '');
      const segments = cleanPath.split('/').filter(Boolean);
      const body = req.body || {};
      const targetNo =
        body.contractNo || body.receiveNo || body.invoiceNo || body.taskNo ||
        body.customerCode || body.code || body.username || null;
      const detail = `${method} ${cleanPath} ${success ? '成功' : '失败'}${error ? '：' + error : ''}`.slice(0, 500);

      void this.prisma.operationLog
        .create({
          data: {
            operatorId: user?.sub || null,
            operatorName: user?.username || '未知用户',
            actionType: 'OTHER',
            targetType: segments[0] ? segments[0].slice(0, 50) : null,
            targetNo: targetNo ? String(targetNo).slice(0, 50) : null,
            detail,
          },
        })
        .catch(() => undefined);
    } catch {
      // 审计失败不影响主流程
    }
  }
}
