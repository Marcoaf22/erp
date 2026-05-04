import { Module } from '@nestjs/common';
import { TenantService } from './services/tenant.service';
import { UserService } from './services/user.service';
import { RoleService } from './services/role.service';
import { TenantRepository } from './repositories/tenant.repository';
import { UserRepository } from './repositories/user.repository';
import { RoleRepository } from './repositories/role.repository';
import { TenantController } from './controllers/tenant.controller';
import { UserController } from './controllers/user.controller';
import { RoleController } from './controllers/role.controller';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';

@Module({
  controllers: [TenantController, UserController, RoleController],
  providers: [
    TenantService,
    UserService,
    RoleService,
    TenantRepository,
    UserRepository,
    RoleRepository,
    JwtAuthGuard,
    TenantGuard,
  ],
  exports: [TenantService, UserService, RoleService],
})
export class AdminModule {}