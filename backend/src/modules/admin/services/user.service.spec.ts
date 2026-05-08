import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException, ConflictException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { UserService } from './user.service';
import { UserRepository } from '../repositories/user.repository';
import { ClsService } from '../../../common/cls/cls.service';

describe('UserService', () => {
  let service: UserService;
  let mockRepo: any;
  let mockCls: any;

  beforeEach(async () => {
    mockRepo = {
      findByEmail: jest.fn(),
      findById: jest.fn(),
      findByTenant: jest.fn(),
      countByTenant: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      softDelete: jest.fn(),
      incrementFailedAttempts: jest.fn(),
      resetFailedAttempts: jest.fn(),
    };

    mockCls = {
      getTenantId: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserService,
        { provide: UserRepository, useValue: mockRepo },
        { provide: ClsService, useValue: mockCls },
      ],
    }).compile();

    service = module.get<UserService>(UserService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('validateLogin', () => {
    const mockUser = {
      id: 'user-1',
      email: 'test@example.com',
      password: '$2b$10$hashedpassword',
      name: 'Test',
      tenantId: 'tenant-1',
      roleId: 'role-1',
      isActive: true,
      lockoutUntil: null,
      failedLoginAttempts: 0,
      role: { id: 'role-1', name: 'Admin' },
      tenant: { id: 'tenant-1', name: 'Test Tenant' },
    };

    it('should return user when credentials are valid', async () => {
      const hashedPassword = await bcrypt.hash('password123', 10);
      const userWithHash = { ...mockUser, password: hashedPassword };
      mockRepo.findByEmail.mockResolvedValue(userWithHash);
      mockRepo.resetFailedAttempts.mockResolvedValue({ ...userWithHash, failedLoginAttempts: 0 });

      const result = await service.validateLogin('test@example.com', 'password123');

      expect(result).toEqual(userWithHash);
      expect(mockRepo.resetFailedAttempts).toHaveBeenCalledWith('user-1', 'tenant-1');
    });

    it('should return null when password is invalid', async () => {
      const hashedPassword = await bcrypt.hash('password123', 10);
      const userWithHash = { ...mockUser, password: hashedPassword };
      mockRepo.findByEmail.mockResolvedValue(userWithHash);
      mockRepo.incrementFailedAttempts.mockResolvedValue({ ...userWithHash, failedLoginAttempts: 1 });
      mockRepo.findById.mockResolvedValue({ ...userWithHash, failedLoginAttempts: 1 });

      const result = await service.validateLogin('test@example.com', 'wrongpassword');

      expect(result).toBeNull();
      expect(mockRepo.incrementFailedAttempts).toHaveBeenCalledWith('user-1', 'tenant-1');
    });

    it('should throw UnauthorizedException when user is inactive', async () => {
      mockRepo.findByEmail.mockResolvedValue({ ...mockUser, isActive: false });

      await expect(
        service.validateLogin('test@example.com', 'password123'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException when user is locked out', async () => {
      const lockedUser = {
        ...mockUser,
        lockoutUntil: new Date(Date.now() + 60000),
      };
      mockRepo.findByEmail.mockResolvedValue(lockedUser);

      await expect(
        service.validateLogin('test@example.com', 'password123'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException after 5 failed attempts', async () => {
      const hashedPassword = await bcrypt.hash('password123', 10);
      const userWithHash = { ...mockUser, password: hashedPassword };
      mockRepo.findByEmail.mockResolvedValue(userWithHash);
      mockRepo.incrementFailedAttempts.mockResolvedValue({ ...userWithHash, failedLoginAttempts: 5 });
      mockRepo.findById.mockResolvedValue({ ...userWithHash, failedLoginAttempts: 5 });

      await expect(
        service.validateLogin('test@example.com', 'wrongpassword'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should return null when user not found', async () => {
      mockRepo.findByEmail.mockResolvedValue(null);

      const result = await service.validateLogin('notfound@example.com', 'password123');

      expect(result).toBeNull();
    });
  });

  describe('create', () => {
    it('should throw ConflictException when email already exists', async () => {
      mockRepo.findByEmail.mockResolvedValue({ id: 'existing-user' });

      await expect(
        service.create({ email: 'test@example.com', tenantId: 'tenant-1', roleId: 'role-1' }),
      ).rejects.toThrow(ConflictException);
    });

    it('should hash password when creating user', async () => {
      mockRepo.findByEmail.mockResolvedValue(null);
      mockRepo.create.mockResolvedValue({ id: 'new-user', email: 'test@example.com' });

      await service.create({
        email: 'test@example.com',
        password: 'plainpassword',
        tenantId: 'tenant-1',
        roleId: 'role-1',
      });

      expect(mockRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ password: expect.any(String) }),
      );
      const createCall = mockRepo.create.mock.calls[0][0];
      expect(createCall.password).not.toBe('plainpassword');
    });
  });

  describe('findAll', () => {
    it('should return paginated users for tenant', async () => {
      mockCls.getTenantId.mockReturnValue('tenant-1');
      mockRepo.findByTenant.mockResolvedValue([{ id: 'user-1' }]);
      mockRepo.countByTenant.mockResolvedValue(1);

      const result = await service.findAll(1, 20);

      expect(result).toEqual({
        data: [{ id: 'user-1' }],
        meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
      });
    });

    it('should throw UnauthorizedException when no tenant context', async () => {
      mockCls.getTenantId.mockReturnValue(undefined);

      await expect(service.findAll()).rejects.toThrow(UnauthorizedException);
    });
  });
});