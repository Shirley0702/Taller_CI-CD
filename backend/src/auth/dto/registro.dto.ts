import {
  IsEmail,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegistroDto {
  @IsString()
  @Length(2, 100)
  nombres: string;

  @IsString()
  @Length(2, 100)
  apellidos: string;

  @IsString()
  @Length(5, 20)
  identificacion: string;

  @IsEmail()
  correo: string;

  @IsOptional()
  @IsString()
  @Length(7, 20)
  telefono?: string;

  @IsString()
  @Matches(/^[a-zA-Z0-9._-]{4,30}$/)
  username: string;

  @IsString()
  @MinLength(10)
  @MaxLength(72)
  password: string;
}
