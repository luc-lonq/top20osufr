import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthGuard, CurrentUser } from './auth.guard';
import { AuthService, isAdminId } from './auth.service';
import { LoginLimitGuard } from './login-limit.guard';
import { OAUTH_STATE_COOKIE, SESSION_COOKIE } from './session-user';
import type { SessionUser } from './session-user';

const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('login')
  login(@Res() res: Response): void {
    const state = randomBytes(16).toString('hex');
    res.cookie(OAUTH_STATE_COOKIE, state, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 10 * 60 * 1000,
    });
    res.redirect(this.authService.getAuthorizeUrl(state));
  }

  @Get('callback')
  @UseGuards(LoginLimitGuard)
  async callback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const expectedState = (req.cookies as Record<string, string>)[
      OAUTH_STATE_COOKIE
    ];
    if (!code || !state || state !== expectedState) {
      throw new BadRequestException('Invalid OAuth callback');
    }

    const session = await this.authService.login(code);
    res.clearCookie(OAUTH_STATE_COOKIE);
    res.cookie(SESSION_COOKIE, session, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: SESSION_MAX_AGE_MS,
    });
    res.redirect(process.env.FRONTEND_URL ?? 'http://localhost:5173/');
  }

  @Get('me')
  @UseGuards(AuthGuard)
  me(@CurrentUser() user: SessionUser): SessionUser {
    return { ...user, isAdmin: isAdminId(user.id) };
  }

  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response): void {
    res.clearCookie(SESSION_COOKIE);
  }
}
