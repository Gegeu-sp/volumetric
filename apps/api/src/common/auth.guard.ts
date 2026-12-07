import {
  Injectable,
  Inject,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';

export const AUTH_CONFIG_TOKEN = Symbol('AUTH_CONFIG_TOKEN');

export interface AuthConfig {
  mode: 'disabled' | 'bearer';
  token?: string;
}

@Injectable()
export class TrainerAuthGuard implements CanActivate {
  constructor(@Inject(AUTH_CONFIG_TOKEN) private readonly authConfig: AuthConfig) {}

  canActivate(context: ExecutionContext): boolean {
    if (this.authConfig.mode !== 'bearer') {
      return true;
    }

    const request = context.switchToHttp().getRequest<{
      path?: string;
      headers: Record<string, string | string[] | undefined>;
    }>();

    if (request.path?.endsWith('/health')) {
      return true;
    }

    const authHeader = request.headers.authorization;
    const raw = Array.isArray(authHeader) ? authHeader[0] : authHeader;
    if (!raw || !raw.startsWith('Bearer ')) {
      throw new UnauthorizedException('Token de autenticação ausente.');
    }

    const provided = raw.slice('Bearer '.length).trim();
    if (!this.authConfig.token || provided !== this.authConfig.token) {
      throw new UnauthorizedException('Token de autenticação inválido.');
    }

    return true;
  }
}
