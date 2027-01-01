import { ExecutionContext, HttpException } from '@nestjs/common';
import { LoginLimitGuard, MAX_LOGINS_PER_WINDOW } from './login-limit.guard';

describe('LoginLimitGuard', () => {
  let guard: LoginLimitGuard;
  const login = (ip: string) =>
    guard.canActivate({
      switchToHttp: () => ({ getRequest: () => ({ ip }) }),
    } as unknown as ExecutionContext);
  const useUp = (ip: string) => {
    for (let i = 0; i < MAX_LOGINS_PER_WINDOW; i++) {
      login(ip);
    }
  };

  beforeEach(() => {
    guard = new LoginLimitGuard();
  });
  afterEach(() => jest.restoreAllMocks());

  it('blocks an address past the limit, not the others', () => {
    useUp('203.0.113.1');
    expect(() => login('203.0.113.1')).toThrow(HttpException);
    expect(login('203.0.113.2')).toBe(true);
  });

  it('lets the address in again in the next window', () => {
    useUp('203.0.113.1');
    jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_000);
    expect(login('203.0.113.1')).toBe(true);
  });

  it('counts the IPv6 addresses of one /64 together', () => {
    useUp('2001:db8:1:2::1');
    expect(() => login('2001:db8:1:2:3:4:5:6')).toThrow(HttpException);
    expect(login('2001:db8:1:3::1')).toBe(true);
  });
});
