import { Module } from '@nestjs/common';
import { OsuApiService } from './osu-api.service';

@Module({
  imports: [],
  controllers: [],
  providers: [OsuApiService],
  exports: [OsuApiService],
})
export class OsuApiModule {}
