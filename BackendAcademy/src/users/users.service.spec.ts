import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [UsersService],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('create() returns the dto with an id', () => {
    const result = service.create({ name: 'Alice', email: 'alice@example.com', password: 'secret123' });
    expect(result).toMatchObject({ name: 'Alice', email: 'alice@example.com' });
    expect(result.id).toBeDefined();
  });

  it('findAll() returns an array', () => {
    expect(Array.isArray(service.findAll())).toBe(true);
  });

  it('findOne() throws NotFoundException for unknown id', () => {
    expect(() => service.findOne(999)).toThrow(NotFoundException);
  });

  it('create() then findOne() returns the created user', () => {
    const created = service.create({ name: 'Bob', email: 'bob@test.com', password: 'pass1234' });
    const found = service.findOne(created.id);
    expect(found).toMatchObject({ name: 'Bob', email: 'bob@test.com' });
  });

  it('update() modifies an existing user', () => {
    const created = service.create({ name: 'Charlie', email: 'charlie@test.com', password: 'pass1234' });
    const updated = service.update(created.id, { name: 'Charlie Updated' });
    expect(updated.name).toBe('Charlie Updated');
  });

  it('remove() deletes a user', () => {
    const created = service.create({ name: 'Dave', email: 'dave@test.com', password: 'pass1234' });
    const result = service.remove(created.id);
    expect(result).toEqual({ deleted: created.id });
    expect(() => service.findOne(created.id)).toThrow(NotFoundException);
  });
});