import { config } from 'dotenv';
import { DataSource, Repository } from 'typeorm';
import { Persona } from './entities/persona.entity';
import { PersonaService } from './persona.service';

config({ path: '../.env', quiet: true });

describe('PersonaService (integración con PostgreSQL)', () => {
  let dataSource: DataSource;
  let repository: Repository<Persona>;
  let service: PersonaService;

  beforeAll(async () => {
    dataSource = new DataSource({
      type: 'postgres',
      host: process.env.DB_TEST_HOST ?? '127.0.0.1',
      port: Number(process.env.DB_TEST_PORT ?? 5435),
      username: process.env.DB_TEST_USERNAME ?? 'biblioteca_test',
      password: process.env.DB_TEST_PASSWORD,
      database: process.env.DB_TEST_NAME ?? 'biblioteca_test_db',
      entities: [Persona],
      synchronize: true,
      dropSchema: true,
    });

    await dataSource.initialize();
    repository = dataSource.getRepository(Persona);
    service = new PersonaService(repository);
  });

  afterEach(async () => {
    if (repository) await repository.clear();
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await dataSource.destroy();
    }
  });

  it('crea y consulta una persona en la base de datos real', async () => {
    const creada = await service.create({
      nombres: 'Ana',
      apellidos: 'Pérez',
      identificacion: 'INT-001',
      correo: 'ana.integracion@example.com',
      telefono: '0991234567',
    });

    const encontrada = await service.findOne(creada.id_persona);

    expect(encontrada).toMatchObject({
      nombres: 'Ana',
      apellidos: 'Pérez',
      identificacion: 'INT-001',
      correo: 'ana.integracion@example.com',
      telefono: '0991234567',
      estado: true,
    });
  });

  it('actualiza y elimina una persona en PostgreSQL', async () => {
    const creada = await service.create({
      nombres: 'Luis',
      apellidos: 'Mora',
      identificacion: 'INT-002',
      correo: 'luis.integracion@example.com',
      telefono: null,
    });

    const actualizada = await service.update(creada.id_persona, {
      telefono: '0987654321',
    });
    expect(actualizada.telefono).toBe('0987654321');

    await service.remove(creada.id_persona);
    await expect(service.findOne(creada.id_persona)).rejects.toThrow(
      'no encontrada',
    );
  });
});
