import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { CreateRolDto } from './dto/create-rol.dto';
import { Rol } from './entities/rol.entity';
import { RolService } from './rol.service';

describe('RolService', () => {
  let service: RolService;

  const repo = {
    create: jest.fn(),
    save: jest.fn(),
    find: jest.fn(),
    findOneBy: jest.fn(),
    preload: jest.fn(),
    remove: jest.fn(),
  };

  const idRol = '6ba7b810-9dad-11d1-80b4-00c04fd430c8';
  const createDto: CreateRolDto = {
    nombre: 'Operador',
    descripcion: 'Gestiona registros de la biblioteca',
  };
  const rol: Rol = {
    id_rol: idRol,
    ...createDto,
    descripcion: createDto.descripcion ?? null,
    estado: true,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RolService,
        { provide: getRepositoryToken(Rol), useValue: repo },
      ],
    }).compile();
    service = module.get<RolService>(RolService);
  });

  it('R01: crea y guarda un rol', async () => {
    repo.create.mockReturnValue(rol);
    repo.save.mockResolvedValue(rol);
    await expect(service.create(createDto)).resolves.toEqual(rol);
    expect(repo.create).toHaveBeenCalledWith(createDto);
    expect(repo.save).toHaveBeenCalledWith(rol);
  });

  it('R02: propaga el error cuando falla el guardado', async () => {
    const error = new Error('Error de persistencia');
    repo.create.mockReturnValue(rol);
    repo.save.mockRejectedValue(error);
    await expect(service.create(createDto)).rejects.toThrow(error);
  });

  it('R03: lista los roles ordenados por nombre', async () => {
    repo.find.mockResolvedValue([rol]);
    await expect(service.findAll()).resolves.toEqual([rol]);
    expect(repo.find).toHaveBeenCalledWith({ order: { nombre: 'ASC' } });
  });

  it('R04: devuelve una lista vacia cuando no hay roles', async () => {
    repo.find.mockResolvedValue([]);
    await expect(service.findAll()).resolves.toEqual([]);
  });

  it('R05: encuentra un rol por UUID', async () => {
    repo.findOneBy.mockResolvedValue(rol);
    await expect(service.findOne(idRol)).resolves.toEqual(rol);
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_rol: idRol });
  });

  it('R06: rechaza un UUID inexistente', async () => {
    repo.findOneBy.mockResolvedValue(null);
    await expect(service.findOne(idRol)).rejects.toThrow(NotFoundException);
  });

  it('R07: actualiza un rol existente', async () => {
    const updateDto = { descripcion: 'Descripcion actualizada' };
    const actualizado = { ...rol, ...updateDto };
    repo.preload.mockResolvedValue(actualizado);
    repo.save.mockResolvedValue(actualizado);
    await expect(service.update(idRol, updateDto)).resolves.toEqual(
      actualizado,
    );
    expect(repo.preload).toHaveBeenCalledWith({ id_rol: idRol, ...updateDto });
  });

  it('R08: rechaza la actualizacion de un rol inexistente', async () => {
    repo.preload.mockResolvedValue(null);
    await expect(service.update(idRol, { estado: false })).rejects.toThrow(
      NotFoundException,
    );
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('R09: elimina un rol existente', async () => {
    repo.findOneBy.mockResolvedValue(rol);
    repo.remove.mockResolvedValue(rol);
    await expect(service.remove(idRol)).resolves.toBeUndefined();
    expect(repo.remove).toHaveBeenCalledWith(rol);
  });

  it('R10: rechaza la eliminacion de un rol inexistente', async () => {
    repo.findOneBy.mockResolvedValue(null);
    await expect(service.remove(idRol)).rejects.toThrow(NotFoundException);
    expect(repo.remove).not.toHaveBeenCalled();
  });
});
