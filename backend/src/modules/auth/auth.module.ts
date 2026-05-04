import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UserService } from '../admin/services/user.service';
import { UserRepository } from '../admin/repositories/user.repository';
import { ClsModule } from '../../common/cls/cls.module';

@Module({
  imports: [
    ClsModule,
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'default-secret-change-me',
      signOptions: { expiresIn: '15m' },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    JwtAuthGuard,
    TenantGuard,
    RolesGuard,
    UserService,
    UserRepository,
  ],
  exports: [AuthService, JwtAuthGuard, TenantGuard, RolesGuard],
})
export class AuthModule {}
