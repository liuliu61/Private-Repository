import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { AccessScopeService, AccessContext } from './access-scope.service';

/**
 * 读取前端传入的 x-organization-id，校验后写入请求上下文。
 * 前端在切换组织后所有请求都会带上该头；没有该头时各接口按
 * AccessScopeService.resolveOrganizationId 的兜底规则处理。
 */
@Injectable()
export class OrganizationContextInterceptor implements NestInterceptor {
  constructor(private readonly scope: AccessScopeService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();
    const raw = request.headers?.['x-organization-id'];
    const header = Array.isArray(raw) ? raw[0] : raw;
    const user = request.user as AccessContext | undefined;
    if (!header || !user || typeof header !== 'string') return next.handle();

    return new Observable((subscriber) => {
      this.scope
        .resolveOrganizationId(user, header.trim())
        .then((organizationId) => {
          user.organizationId = organizationId;
          next.handle().subscribe(subscriber);
        })
        .catch((error) => subscriber.error(error));
    });
  }
}
