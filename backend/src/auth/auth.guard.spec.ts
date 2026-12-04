import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AdminGuard, AuthGuard } from './auth.guard';
import { SESSION_COOKIE, SessionUser } from './session-user';

describe('AuthGuard and AdminGuard', () => {
  const jwt = new JwtService({ secret: 'test' });
  const user: SessionUser = {
    id: 12,
    username: 'admin',
    countryCode: 'FR',
    avatarUrl: '',
    playCount: 50_000,
    isAdmin: true,
    canVote: true,
    voteBlockers: [],
  };

  // A request carrying `cookie` as its session, if any.
  function context(cookie?: string): {
    ctx: ExecutionContext;
    request: { cookies: Record<string, string>; user?: SessionUser };
  } {
    const cookies: Record<string, string> = cookie
      ? { [SESSION_COOKIE]: cookie }
      : {};
    const request = { cookies };
    const ctx = {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    return { ctx, request };
  }

  afterEach(() => {
    delete process.env.ADMIN_OSU_IDS;
  });

  it('refuses a request without a session, or with a forged one', async () => {
    const guard = new AuthGuard(jwt);
    await expect(guard.canActivate(context().ctx)).rejects.toThrow(
      UnauthorizedException,
    );
    const forged = await new JwtService({ secret: 'other' }).signAsync(user);
    await expect(guard.canActivate(context(forged).ctx)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('lets a signed-in user through, with their session', async () => {
    const { ctx, request } = context(await jwt.signAsync(user));
    await expect(new AuthGuard(jwt).canActivate(ctx)).resolves.toBe(true);
    expect(request.user).toMatchObject({ id: 12 });
  });

  it('lets an admin in only while their id is in ADMIN_OSU_IDS', async () => {
    const guard = new AdminGuard(jwt);
    const token = await jwt.signAsync(user);
    process.env.ADMIN_OSU_IDS = '5,12';
    await expect(guard.canActivate(context(token).ctx)).resolves.toBe(true);
    // Removed: the session still says isAdmin, the guard says no.
    process.env.ADMIN_OSU_IDS = '5';
    await expect(guard.canActivate(context(token).ctx)).rejects.toThrow(
      ForbiddenException,
    );
  });
});
