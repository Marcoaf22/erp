import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UserService } from '../../modules/admin/services/user.service';

export interface JwtPayload {
  sub: string;
  tenantId: string;
  roleId: string;
  email: string;
}

export interface TokenResponse {
  accessToken: string;
  user: {
    id: string;
    email: string;
    name: string | null;
    role: { id: string; name: string };
    tenant: { id: string; name: string };
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly userService: UserService,
  ) {}

  async validateLogin(email: string, password: string): Promise<TokenResponse> {
    const user = await this.userService.validateLogin(email, password);

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const payload: JwtPayload = {
      sub: user.id,
      tenantId: user.tenantId,
      roleId: user.roleId,
      email: user.email,
    };

    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: {
          id: user.role.id,
          name: user.role.name,
        },
        tenant: {
          id: user.tenant.id,
          name: user.tenant.name,
        },
      },
    };
  }

  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 12);
  }
}
