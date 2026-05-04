import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../../prisma/prisma.service';
import { UserRepository } from './user.repository';

describe('UserRepository - Tenant Isolation', () => {
  let repository: UserRepository;
  let mockPrisma: any;

  beforeEach(async () => {
    mockPrisma = {
      user: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserRepository,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    repository = module.get<UserRepository>(UserRepository);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('findById', () => {
    it('should filter by tenantId in query', async () => {
      const mockUser = { id: 'user-1', tenantId: 'tenant-1', email: 'test@example.com' };
      mockPrisma.user.findFirst.mockResolvedValue(mockUser);

      await repository.findById('user-1', 'tenant-1');

      expect(mockPrisma.user.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'user-1',
            tenantId: 'tenant-1',
          }),
        }),
      );
    });

    it('should include role relation', async () => {
      mockPrisma.user.findFirst.mockResolvedValue({ id: 'user-1' });

      await repository.findById('user-1', 'tenant-1');

      expect(mockPrisma.user.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining({
            role: true,
          }),
        }),
      );
    });
  });

  describe('findByTenant', () => {
    it('should filter all queries by tenantId', async () => {
      mockPrisma.user.findMany.mockResolvedValue([]);
      mockPrisma.user.count.mockResolvedValue(0);

      await repository.findByTenant('tenant-1', 1, 20);

      expect(mockPrisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: 'tenant-1',
          }),
        }),
      );
    });

    it('should apply pagination', async () => {
      mockPrisma.user.findMany.mockResolvedValue([]);

      await repository.findByTenant('tenant-1', 2, 10);

      expect(mockPrisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 10,
          take: 10,
        }),
      );
    });
  });

  describe('softDelete', () => {
    it('should set deletedAt instead of deleting', async () => {
      const deletedAt = new Date();
      mockPrisma.user.update.mockResolvedValue({ id: 'user-1', deletedAt });

      await repository.softDelete('user-1', 'tenant-1');

      expect(mockPrisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            deletedAt: expect.any(Date),
          }),
        }),
      );
    });
  });

  describe('create', () => {
    it('should always include tenantId in create data', async () => {
      mockPrisma.user.create.mockResolvedValue({ id: 'new-user' });

      await repository.create({
        email: 'new@example.com',
        tenantId: 'tenant-1',
        roleId: 'role-1',
      });

      expect(mockPrisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenantId: 'tenant-1',
          }),
        }),
      );
    });
  });
});
