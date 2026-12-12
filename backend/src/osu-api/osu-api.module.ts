import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OsuApiController } from './osu-api.controller';
import { OsuApiRequest } from './osu-api-request.entity';
import { OsuApiService } from './osu-api.service';

@Module({
  imports: [TypeOrmModule.forFeature([OsuApiRequest])],
  controllers: [OsuApiController],
  providers: [OsuApiService],
  exports: [OsuApiService],
})
export class OsuApiModule {}
