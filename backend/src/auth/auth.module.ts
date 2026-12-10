import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Rol } from '../rol/entities/rol.entity';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { CodigoService } from './codigo.service';
import { UsuarioRol } from './entities/usuario-rol.entity';
import { Usuario } from './entities/usuario.entity';
import { VerificacionUsuario } from './entities/verificacion-usuario.entity';
import { JwtStrategy } from './jwt.strategy';
import { MailService } from './mail.service';
import { RolesGuard } from './roles.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature([Usuario, UsuarioRol, VerificacionUsuario, Rol]),
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: configService.get<number>('JWT_EXPIRES_SECONDS', 3600),
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, CodigoService, MailService, JwtStrategy, RolesGuard],
  exports: [RolesGuard],
})
export class AuthModule {}
