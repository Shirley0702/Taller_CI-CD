import { IsString, Length, Matches } from 'class-validator';

export class VerificarCodigoDto {
  @IsString()
  @Length(4, 50)
  username: string;

  @IsString()
  @Matches(/^\d{6}$/)
  codigo: string;
}
