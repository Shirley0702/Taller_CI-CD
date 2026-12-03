import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { PersonaService } from './persona.service';
import { Persona } from './entities/persona.entity';
import { CreatePersonaDto } from './dto/create-persona.dto';

describe('PersonaService', () => {
  let service: PersonaService;

  const repo = {
    create: jest.fn(),
    save: jest.fn(),
    find: jest.fn(),
    findOneBy: jest.fn(),
    preload: jest.fn(),
    remove: jest.fn(),
  };

  const idPersona = '550e8400-e29b-41d4-a716-446655440000';
  const createDto: CreatePersonaDto = {
    nombres: 'Ana',
    apellidos: 'Perez',
    identificacion: 'PRUEBA-001',
    correo: 'ana.prueba@example.com',
    telefono: '0991234567',
  };
  const persona: Persona = {
    id_persona: idPersona,
    ...createDto,
    telefono: createDto.telefono ?? null,
    estado: true,
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PersonaService,
        {
          provide: getRepositoryToken(Persona),
          useValue: repo,
        },
      ],
    }).compile();

    service = module.get<PersonaService>(PersonaService);
  });

  it('C01: crea y guarda una persona', async () => {
    repo.create.mockReturnValue(persona);
    repo.save.mockResolvedValue(persona);

    await expect(service.create(createDto)).resolves.toEqual(persona);
    expect(repo.create).toHaveBeenCalledWith(createDto);
    expect(repo.save).toHaveBeenCalledWith(persona);
  });

  it('C02: propaga el error cuando falla el guardado', async () => {
    const error = new Error('Error de persistencia');
    repo.create.mockReturnValue(persona);
    repo.save.mockRejectedValue(error);

    await expect(service.create(createDto)).rejects.toThrow(error);
    expect(repo.create).toHaveBeenCalledWith(createDto);
    expect(repo.save).toHaveBeenCalledWith(persona);
  });

  it('C03: lista las personas ordenadas por apellidos y nombres', async () => {
    repo.find.mockResolvedValue([persona]);

    await expect(service.findAll()).resolves.toEqual([persona]);
    expect(repo.find).toHaveBeenCalledWith({
      order: { apellidos: 'ASC', nombres: 'ASC' },
    });
  });

  it('C04: devuelve una lista vacia cuando no hay personas', async () => {
    repo.find.mockResolvedValue([]);

    await expect(service.findAll()).resolves.toEqual([]);
    expect(repo.find).toHaveBeenCalledTimes(1);
  });

  it('C05: encuentra una persona por UUID', async () => {
    repo.findOneBy.mockResolvedValue(persona);

    await expect(service.findOne(idPersona)).resolves.toEqual(persona);
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_persona: idPersona });
  });

  it('C06: rechaza un ID que no existe', async () => {
    repo.findOneBy.mockResolvedValue(null);

    await expect(service.findOne(idPersona)).rejects.toThrow(NotFoundException);
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_persona: idPersona });
  });

  it('C07: actualiza una persona existente', async () => {
    const updateDto = { telefono: '0987654321' };
    const personaActualizada = { ...persona, ...updateDto };
    repo.preload.mockResolvedValue(personaActualizada);
    repo.save.mockResolvedValue(personaActualizada);

    await expect(service.update(idPersona, updateDto)).resolves.toEqual(
      personaActualizada,
    );
    expect(repo.preload).toHaveBeenCalledWith({
      id_persona: idPersona,
      ...updateDto,
    });
    expect(repo.save).toHaveBeenCalledWith(personaActualizada);
  });

  it('C08: rechaza la actualizacion de una persona inexistente', async () => {
    const updateDto = { telefono: '0987654321' };
    repo.preload.mockResolvedValue(null);

    await expect(service.update(idPersona, updateDto)).rejects.toThrow(
      NotFoundException,
    );
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('C09: elimina una persona existente', async () => {
    repo.findOneBy.mockResolvedValue(persona);
    repo.remove.mockResolvedValue(persona);

    await expect(service.remove(idPersona)).resolves.toBeUndefined();
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_persona: idPersona });
    expect(repo.remove).toHaveBeenCalledWith(persona);
  });

  it('C10: rechaza la eliminacion de una persona inexistente', async () => {
    repo.findOneBy.mockResolvedValue(null);

    await expect(service.remove(idPersona)).rejects.toThrow(NotFoundException);
    expect(repo.remove).not.toHaveBeenCalled();
  });
});
