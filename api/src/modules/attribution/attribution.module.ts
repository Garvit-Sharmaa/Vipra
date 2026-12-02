import { Module } from '@nestjs/common';
import { AttributionController } from './attribution.controller';
import { MembersModule } from '../members/members.module';

@Module({
  imports: [MembersModule],
  controllers: [AttributionController],
})
export class AttributionModule {}
