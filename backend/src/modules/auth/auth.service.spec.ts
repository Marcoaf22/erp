import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { UserService } from '../../modules/admin/services/user.service';

describe('AuthService', () => {
  let service: AuthService;
  let jwtService: JwtService;
  let userService: UserService;

  const mockUserService = {
    validateLogin: jest.fn(),
  };

  const mockJwtService = {
    sign: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UserService, useValue: mockUserService },
        { provide: JwtService, useValue: mockJwtService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    jwtService = module.get<JwtService>(JwtService);
    userService = module.get<UserService>(UserService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('validateLogin', () => {
    it('should return token and user when credentials are valid', async () => {
      const mockUser = {
        id: 'user-1',
        email: 'test@example.com',
        name: 'Test User',
        tenantId: 'tenant-1',
        roleId: 'role-1',
        role: { id: 'role-1', name: 'Admin' },
        tenant: { id: 'tenant-1', name: 'Test Tenant' },
      };

      mockUserService.validateLogin.mockResolvedValue(mockUser);
      mockJwtService.sign.mockReturnValue('jwt-token');

      const result = await service.validateLogin('test@example.com', 'password123');

      expect(result).toEqual({
        accessToken: 'jwt-token',
        user: {
          id: 'user-1',
          email: 'test@example.com',
          name: 'Test User',
          role: { id: 'role-1', name: 'Admin' },
          tenant: { id: 'tenant-1', name: 'Test Tenant' },
        },
      });
      expect(mockJwtService.sign).toHaveBeenCalledWith({
        sub: 'user-1',
        tenantId: 'tenant-1',
        roleId: 'role-1',
        email: 'test@example.com',
      });
    });

    it('should throw UnauthorizedException when credentials are invalid', async () => {
      mockUserService.validateLogin.mockResolvedValue(null);

      await expect(
        service.validateLogin('invalid@example.com', 'wrongpassword'),
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
