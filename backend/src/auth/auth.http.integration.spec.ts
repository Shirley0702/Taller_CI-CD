import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Server } from 'http';
import request from 'supertest';
import { DataSource, Repository } from 'typeorm';
import { PersonaModule } from '../persona/persona.module';
import { Persona } from '../persona/entities/persona.entity';
import { Rol } from '../rol/entities/rol.entity';
import { RolModule } from '../rol/rol.module';
import { AuthModule } from './auth.module';
import { UsuarioRol } from './entities/usuario-rol.entity';
import { Usuario } from './entities/usuario.entity';
import { VerificacionUsuario } from './entities/verificacion-usuario.entity';
import { MailService } from './mail.service';

describe('Auth HTTP (integración con PostgreSQL)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let usuarioRepository: Repository<Usuario>;
  let rolRepository: Repository<Rol>;
  let usuarioRolRepository: Repository<UsuarioRol>;
  let codigoEnviado = '';
  let tokenLector = '';
  let httpServer: Server;

  const registro = {
    nombres: 'María',
    apellidos: 'Torres',
    identificacion: 'AUTH-001',
    correo: 'maria.auth@example.com',
    telefono: '0991112233',
    username: 'maria.lector',
    password: 'ClaveSegura123!',
  };

  beforeAll(async () => {
    const mailMock = {
      enviarCodigo: jest.fn((_destinatario: string, codigo: string) => {
        codigoEnviado = codigo;
        return Promise.resolve();
      }),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath: '../.env',
        }),
        TypeOrmModule.forRootAsync({
          inject: [ConfigService],
          useFactory: (config: ConfigService) => ({
            type: 'postgres',
            host: config.get<string>('DB_TEST_HOST', '127.0.0.1'),
            port: config.get<number>('DB_TEST_PORT', 5435),
            username: config.get<string>('DB_TEST_USERNAME', 'biblioteca_test'),
            password: config.getOrThrow<string>('DB_TEST_PASSWORD'),
            database: config.get<string>('DB_TEST_NAME', 'biblioteca_test_db'),
            entities: [Persona, Rol, Usuario, UsuarioRol, VerificacionUsuario],
            synchronize: true,
            dropSchema: true,
          }),
        }),
        AuthModule,
        PersonaModule,
        RolModule,
      ],
    })
      .overrideProvider(MailService)
      .useValue(mailMock)
      .compile();

    app = moduleRef.createNestApplication({ logger: false });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    httpServer = app.getHttpServer() as Server;

    dataSource = app.get(DataSource);
    usuarioRepository = dataSource.getRepository(Usuario);
    rolRepository = dataSource.getRepository(Rol);
    usuarioRolRepository = dataSource.getRepository(UsuarioRol);
    await rolRepository.save([
      rolRepository.create({
        nombre: 'ADMINISTRADOR',
        descripcion: 'Administración completa',
      }),
      rolRepository.create({
        nombre: 'LECTOR',
        descripcion: 'Acceso de lectura',
      }),
    ]);
  });

  afterAll(async () => {
    await app?.close();
  });

  it('AUTH01: registra Persona, Usuario, UsuarioRol y verificación', async () => {
    const response = await request(httpServer)
      .post('/auth/registro')
      .send(registro)
      .expect(201);

    expect(response.body).toMatchObject({ username: registro.username });
    expect(codigoEnviado).toMatch(/^\d{6}$/);
    expect(await dataSource.getRepository(Persona).count()).toBe(1);
    expect(await usuarioRepository.count()).toBe(1);
    expect(await usuarioRolRepository.count()).toBe(1);
    expect(await dataSource.getRepository(VerificacionUsuario).count()).toBe(1);
  });

  it('AUTH02: rechaza el registro duplicado con HTTP 409', async () => {
    await request(httpServer).post('/auth/registro').send(registro).expect(409);
  });

  it('AUTH03: revierte Persona y Usuario si falla UsuarioRol', async () => {
    await dataSource.query(
      `CREATE OR REPLACE FUNCTION lab04_fallar_rol() RETURNS trigger AS $$
       BEGIN RAISE EXCEPTION 'fallo controlado para rollback'; END; $$ LANGUAGE plpgsql`,
    );
    await dataSource.query(
      `CREATE TRIGGER lab04_forzar_error BEFORE INSERT ON usuario_rol
       FOR EACH ROW EXECUTE FUNCTION lab04_fallar_rol()`,
    );
    try {
      await request(httpServer)
        .post('/auth/registro')
        .send({
          ...registro,
          identificacion: 'AUTH-ROLLBACK',
          correo: 'rollback.auth@example.com',
          username: 'rollback.user',
        })
        .expect(500);
      const filas = await dataSource.query<Array<{ total: number }>>(
        'SELECT COUNT(*)::int AS total FROM persona WHERE identificacion=$1',
        ['AUTH-ROLLBACK'],
      );
      expect(filas[0].total).toBe(0);
    } finally {
      await dataSource.query(
        'DROP TRIGGER IF EXISTS lab04_forzar_error ON usuario_rol',
      );
      await dataSource.query('DROP FUNCTION IF EXISTS lab04_fallar_rol()');
    }
  });

  it('AUTH04: impide login antes de verificar y permite reenviar', async () => {
    await request(httpServer)
      .post('/auth/login')
      .send({ username: registro.username, password: registro.password })
      .expect(401);

    const pendiente = await request(httpServer)
      .post('/auth/reenviar')
      .send({ username: registro.username })
      .expect(201);
    const inexistente = await request(httpServer)
      .post('/auth/reenviar')
      .send({ username: 'cuenta.inexistente' })
      .expect(201);
    expect(pendiente.body).toEqual(inexistente.body);
  });

  it('AUTH05: rechaza un código incorrecto y acepta el enviado', async () => {
    await request(httpServer)
      .post('/auth/verificar')
      .send({ username: registro.username, codigo: '000000' })
      .expect(400);

    await request(httpServer)
      .post('/auth/verificar')
      .send({ username: registro.username, codigo: codigoEnviado })
      .expect(201);
  });

  it('AUTH06: rechaza credenciales inválidas y entrega un JWT válido', async () => {
    await request(httpServer)
      .post('/auth/login')
      .send({ username: registro.username, password: 'Incorrecta2026!' })
      .expect(401);

    const login = await request(httpServer)
      .post('/auth/login')
      .send({ username: registro.username, password: registro.password })
      .expect(201);
    const loginBody = login.body as { access_token: string; roles: string[] };
    tokenLector = loginBody.access_token;

    expect(tokenLector.split('.')).toHaveLength(3);
    expect(loginBody.roles).toContain('LECTOR');
  });

  it('AUTH07: aplica 401 sin token y 403 al rol LECTOR', async () => {
    await request(httpServer).get('/persona').expect(401);

    await request(httpServer)
      .get('/auth/perfil')
      .set('Authorization', `Bearer ${tokenLector}`)
      .expect(200);
    await request(httpServer)
      .get('/auth/admin/usuarios')
      .set('Authorization', `Bearer ${tokenLector}`)
      .expect(403);
    await request(httpServer)
      .get('/persona')
      .set('Authorization', `Bearer ${tokenLector}`)
      .expect(403);
  });

  it('AUTH08: reconoce ADMINISTRADOR con el mismo JWT y autoriza 200', async () => {
    const usuario = await usuarioRepository.findOneByOrFail({
      username: registro.username,
    });
    const rolAdmin = await rolRepository.findOneByOrFail({
      nombre: 'ADMINISTRADOR',
    });
    await usuarioRolRepository.save(
      usuarioRolRepository.create({
        id_usuario: usuario.id_usuario,
        id_rol: rolAdmin.id_rol,
      }),
    );

    await request(httpServer)
      .get('/auth/admin/usuarios')
      .set('Authorization', `Bearer ${tokenLector}`)
      .expect(200);
    await request(httpServer)
      .get('/persona')
      .set('Authorization', `Bearer ${tokenLector}`)
      .expect(200);
  });
});
