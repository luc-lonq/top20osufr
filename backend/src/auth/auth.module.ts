import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { OsuApiModule } from '../osu-api/osu-api.module';
import { AdminGuard, AuthGuard } from './auth.guard';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

// Global so any module can use AuthGuard / AdminGuard without importing it.
@Global()
@Module({
  imports: [
    OsuApiModule,
    JwtModule.registerAsync({
      useFactory: () => {
        const secret = process.env.JWT_SECRET;
        if (!secret) {
          throw new Error('JWT_SECRET must be set');
        }
        return { secret, signOptions: { expiresIn: '7d' } };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, AuthGuard, AdminGuard],
  exports: [JwtModule, AuthGuard, AdminGuard],
})
export class AuthModule {}
