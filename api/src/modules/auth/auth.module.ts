import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import {
  FakeOtpProvider,
  Msg91OtpProvider,
  TwilioOtpProvider,
  OtpProviderFactory,
} from './otp/otp.provider';

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_ACCESS_SECRET', 'fallback-dev-secret-change-me'),
        signOptions: {
          // expiresIn as number of seconds (900 = 15 min)
          expiresIn: 900,
        },
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    JwtAuthGuard,
    FakeOtpProvider,
    Msg91OtpProvider,
    TwilioOtpProvider,
    OtpProviderFactory,
  ],
  exports: [AuthService, JwtAuthGuard],
})
export class AuthModule {}
