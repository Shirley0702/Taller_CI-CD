import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { DataSource, Repository } from 'typeorm';
import { Persona } from '../persona/entities/persona.entity';
import { Rol } from '../rol/entities/rol.entity';
import { CodigoService } from './codigo.service';
import { LoginDto } from './dto/login.dto';
import { RegistroDto } from './dto/registro.dto';
import { VerificarCodigoDto } from './dto/verificar-codigo.dto';
import { UsuarioRol } from './entities/usuario-rol.entity';
import { Usuario } from './entities/usuario.entity';
import { VerificacionUsuario } from './entities/verificacion-usuario.entity';
import { MailService } from './mail.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Usuario)
    private readonly usuarioRepository: Repository<Usuario>,
    @InjectRepository(UsuarioRol)
    private readonly usuarioRolRepository: Repository<UsuarioRol>,
    @InjectRepository(VerificacionUsuario)
    private readonly verificacionRepository: Repository<VerificacionUsuario>,
    @InjectRepository(Rol)
    private readonly rolRepository: Repository<Rol>,
    private readonly codigoService: CodigoService,
    private readonly mailService: MailService,
    private readonly jwtService: JwtService,
  ) {}

  async registrar(dto: RegistroDto) {
    const { codigo, resumen } = this.codigoService.generar();
    const resultado = await this.dataSource.transaction(async (manager) => {
      const duplicado = await manager.findOne(Usuario, {
        where: { username: dto.username },
      });
      const personaDuplicada = await manager.findOne(Persona, {
        where: [{ identificacion: dto.identificacion }, { correo: dto.correo }],
      });
      if (duplicado || personaDuplicada) {
        throw new ConflictException(
          'Ya existe una cuenta con esos datos de identificación',
        );
      }

      const rolLector = await manager.findOne(Rol, {
        where: { nombre: 'LECTOR', estado: true },
      });
      if (!rolLector) {
        throw new ConflictException('El rol LECTOR no está configurado');
      }

      const persona = manager.create(Persona, {
        nombres: dto.nombres,
        apellidos: dto.apellidos,
        identificacion: dto.identificacion,
        correo: dto.correo,
        telefono: dto.telefono ?? null,
      });
      await manager.save(persona);

      const usuario = manager.create(Usuario, {
        id_persona: persona.id_persona,
        username: dto.username,
        password_hash: await bcrypt.hash(dto.password, 12),
      });
      await manager.save(usuario);

      await manager.save(
        manager.create(UsuarioRol, {
          id_usuario: usuario.id_usuario,
          id_rol: rolLector.id_rol,
        }),
      );

      await manager.save(
        manager.create(VerificacionUsuario, {
          id_usuario: usuario.id_usuario,
          codigo_hash: resumen,
          vence_en: new Date(Date.now() + 10 * 60 * 1000),
        }),
      );

      return { persona, usuario };
    });

    let correoEnviado = true;
    try {
      await this.mailService.enviarCodigo(dto.correo, codigo);
    } catch {
      correoEnviado = false;
    }

    return {
      mensaje: correoEnviado
        ? 'Registro creado. Revisa Mailpit para verificar el correo.'
        : 'Registro creado. Usa /auth/reenviar para solicitar otro código.',
      id_persona: resultado.persona.id_persona,
      id_usuario: resultado.usuario.id_usuario,
      username: resultado.usuario.username,
      correo_enviado: correoEnviado,
    };
  }

  async reenviar(username: string) {
    const usuario = await this.usuarioRepository.findOne({
      where: { username },
    });
    const respuesta = {
      mensaje: 'Si la cuenta está pendiente, se procesará el reenvío.',
    };
    if (!usuario || usuario.correo_verificado) return respuesta;

    const { codigo, resumen } = this.codigoService.generar();
    await this.dataSource.transaction(async (manager) => {
      await manager.update(
        VerificacionUsuario,
        { id_usuario: usuario.id_usuario, usado: false },
        { usado: true },
      );
      await manager.save(
        manager.create(VerificacionUsuario, {
          id_usuario: usuario.id_usuario,
          codigo_hash: resumen,
          vence_en: new Date(Date.now() + 10 * 60 * 1000),
        }),
      );
    });

    try {
      await this.mailService.enviarCodigo(usuario.persona.correo, codigo);
    } catch {
      return respuesta;
    }
    return respuesta;
  }

  async verificarCodigo(dto: VerificarCodigoDto) {
    const usuario = await this.usuarioRepository.findOne({
      where: { username: dto.username },
    });
    if (!usuario) throw new BadRequestException('Código inválido');

    const verificacion = await this.verificacionRepository.findOne({
      where: { id_usuario: usuario.id_usuario, usado: false },
      order: { fecha_creacion: 'DESC' },
    });
    if (!verificacion) throw new BadRequestException('Código inválido');
    if (verificacion.vence_en.getTime() < Date.now()) {
      throw new BadRequestException('El código de verificación expiró');
    }
    if (verificacion.intentos >= 5) {
      throw new BadRequestException('Se agotaron los intentos permitidos');
    }

    if (!this.codigoService.validar(dto.codigo, verificacion.codigo_hash)) {
      verificacion.intentos += 1;
      await this.verificacionRepository.save(verificacion);
      throw new BadRequestException('Código inválido');
    }

    await this.dataSource.transaction(async (manager) => {
      verificacion.usado = true;
      usuario.correo_verificado = true;
      await manager.save(verificacion);
      await manager.save(usuario);
    });

    return { mensaje: 'Correo verificado correctamente' };
  }

  async login(dto: LoginDto) {
    const usuario = await this.usuarioRepository.findOne({
      where: { username: dto.username },
    });
    if (
      !usuario ||
      !usuario.estado ||
      !(await bcrypt.compare(dto.password, usuario.password_hash))
    ) {
      throw new UnauthorizedException('Credenciales incorrectas');
    }
    if (!usuario.correo_verificado) {
      throw new UnauthorizedException('El correo todavía no está verificado');
    }

    const roles = await this.obtenerRoles(usuario.id_usuario);
    const accessToken = await this.jwtService.signAsync({
      sub: usuario.id_usuario,
      username: usuario.username,
      roles,
    });
    return { access_token: accessToken, token_type: 'Bearer', roles };
  }

  async listarUsuarios() {
    const usuarios = await this.usuarioRepository.find({
      order: { fecha_creacion: 'DESC' },
    });
    return Promise.all(
      usuarios.map(async (usuario) => ({
        id_usuario: usuario.id_usuario,
        username: usuario.username,
        correo_verificado: usuario.correo_verificado,
        estado: usuario.estado,
        persona: usuario.persona,
        roles: await this.obtenerRoles(usuario.id_usuario),
      })),
    );
  }

  private async obtenerRoles(idUsuario: string): Promise<string[]> {
    const asignaciones = await this.usuarioRolRepository.find({
      where: { id_usuario: idUsuario, estado: true },
      relations: { rol: true },
    });
    return asignaciones
      .filter((asignacion) => asignacion.rol.estado)
      .map((asignacion) => asignacion.rol.nombre);
  }
}
