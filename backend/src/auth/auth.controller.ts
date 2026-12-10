import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { ReenviarDto } from './dto/reenviar.dto';
import { RegistroDto } from './dto/registro.dto';
import { VerificarCodigoDto } from './dto/verificar-codigo.dto';
import { Roles } from './roles.decorator';
import { RolesGuard } from './roles.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('registro')
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  registrar(@Body() dto: RegistroDto) {
    return this.authService.registrar(dto);
  }

  @Post('verificar')
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  verificar(@Body() dto: VerificarCodigoDto) {
    return this.authService.verificarCodigo(dto);
  }

  @Post('reenviar')
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  reenviar(@Body() dto: ReenviarDto) {
    return this.authService.reenviar(dto.username);
  }

  @Post('login')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Get('perfil')
  @UseGuards(AuthGuard('jwt'))
  perfil(@Req() request: { user: unknown }) {
    return request.user;
  }

  @Get('admin/usuarios')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('ADMINISTRADOR')
  listarUsuarios() {
    return this.authService.listarUsuarios();
  }
}
