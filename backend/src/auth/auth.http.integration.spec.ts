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

    app = moduleRef.createNestApplication();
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

  it('AUTH02: impide login antes de verificar el correo', async () => {
    await request(httpServer)
      .post('/auth/login')
      .send({ username: registro.username, password: registro.password })
      .expect(401);
  });

  it('AUTH03: rechaza un código incorrecto y acepta el enviado', async () => {
    await request(httpServer)
      .post('/auth/verificar')
      .send({ username: registro.username, codigo: '000000' })
      .expect(401);

    await request(httpServer)
      .post('/auth/verificar')
      .send({ username: registro.username, codigo: codigoEnviado })
      .expect(201);
  });

  it('AUTH04: entrega JWT a LECTOR y aplica respuestas 401 y 403', async () => {
    await request(httpServer).get('/persona').expect(401);

    const login = await request(httpServer)
      .post('/auth/login')
      .send({ username: registro.username, password: registro.password })
      .expect(201);
    const loginBody = login.body as { access_token: string; roles: string[] };
    tokenLector = loginBody.access_token;

    expect(loginBody.roles).toContain('LECTOR');
    await request(httpServer)
      .get('/persona')
      .set('Authorization', `Bearer ${tokenLector}`)
      .expect(403);
  });

  it('AUTH05: permite al ADMINISTRADOR consultar usuarios y Persona', async () => {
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

    const login = await request(httpServer)
      .post('/auth/login')
      .send({ username: registro.username, password: registro.password })
      .expect(201);
    const loginBody = login.body as { access_token: string; roles: string[] };
    const tokenAdmin = loginBody.access_token;
    expect(loginBody.roles).toContain('ADMINISTRADOR');

    await request(httpServer)
      .get('/auth/admin/usuarios')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .expect(200);
    await request(httpServer)
      .get('/persona')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .expect(200);
  });
});
