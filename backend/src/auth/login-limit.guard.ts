import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Request } from 'express';

const WINDOW_MS = 60_000;
export const MAX_LOGINS_PER_WINDOW = 10;

// Every OAuth callback sends a request to osu!, outside our API budget, and
// needs no account: without a limit anyone could get the app blocked there.
// shortcut: counted in memory, move to a shared store if the backend runs more than once.
@Injectable()
export class LoginLimitGuard implements CanActivate {
  private windowStart = 0;
  private readonly counts = new Map<string, number>();

  canActivate(context: ExecutionContext): boolean {
    const { ip } = context.switchToHttp().getRequest<Request>();
    const now = Date.now();
    if (now - this.windowStart >= WINDOW_MS) {
      this.windowStart = now;
      this.counts.clear();
    }
    const key = clientKey(ip ?? '');
    const count = (this.counts.get(key) ?? 0) + 1;
    this.counts.set(key, count);
    if (count > MAX_LOGINS_PER_WINDOW) {
      throw new HttpException(
        'Trop de connexions, réessaie dans une minute.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return true;
  }
}

// One IPv6 user owns a whole /64: the addresses in it count together.
function clientKey(ip: string): string {
  return ip.includes('.')
    ? ip
    : ip.split('::')[0].split(':').slice(0, 4).join(':');
}
