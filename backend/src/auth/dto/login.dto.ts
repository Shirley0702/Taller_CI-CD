import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @IsString()
  @Matches(/^[a-zA-Z0-9._-]{4,30}$/)
  username: string;

  @IsString()
  @MinLength(10)
  @MaxLength(72)
  password: string;
}
