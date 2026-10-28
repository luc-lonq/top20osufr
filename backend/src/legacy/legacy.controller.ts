import { Controller, Get } from '@nestjs/common';
import { LegacyService } from './legacy.service';
import type { LegacySnapshot } from './legacy.service';

@Controller('legacy')
export class LegacyController {
  constructor(private readonly legacyService: LegacyService) {}

  @Get('players')
  getSnapshots(): LegacySnapshot[] {
    return this.legacyService.getSnapshots();
  }
}
