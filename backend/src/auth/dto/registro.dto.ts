import {
  IsEmail,
  IsOptional,
  IsString,
  Length,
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
  @Length(4, 50)
  username: string;

  @IsString()
  @MinLength(8)
  password: string;
}
