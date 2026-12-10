import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { InjectRepository } from '@nestjs/typeorm';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { DataSource, Repository } from 'typeorm';
import { Usuario } from './entities/usuario.entity';

type JwtPayload = { sub: string; username: string };

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    @InjectRepository(Usuario)
    private readonly usuarioRepository: Repository<Usuario>,
    private readonly dataSource: DataSource,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload) {
    const usuario = await this.usuarioRepository.findOneBy({
      id_usuario: payload.sub,
      estado: true,
      correo_verificado: true,
    });
    if (!usuario) throw new UnauthorizedException('Cuenta no disponible');

    const filas = await this.dataSource.query<Array<{ nombre: string }>>(
      `SELECT r.nombre
         FROM usuario_rol ur
         JOIN rol r ON r.id_rol = ur.id_rol
        WHERE ur.id_usuario = $1 AND ur.estado = true AND r.estado = true`,
      [usuario.id_usuario],
    );

    return {
      id_usuario: usuario.id_usuario,
      username: usuario.username,
      roles: filas.map((fila) => fila.nombre),
    };
  }
}
