import { IsString, Matches } from 'class-validator';

export class VerificarCodigoDto {
  @IsString()
  @Matches(/^[a-zA-Z0-9._-]{4,30}$/)
  username: string;

  @IsString()
  @Matches(/^\d{6}$/)
  codigo: string;
}
