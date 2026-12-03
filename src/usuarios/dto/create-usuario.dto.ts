import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';

export class CreateUsuarioDto {
  @IsString()
  @IsNotEmpty()
  @Length(7, 15, { message: 'El CI debe tener entre 7 y 15 caracteres.' })
  ci: string;

  @IsString()
  @IsNotEmpty()
  nombreCompleto: string;

  @IsEmail({}, { message: 'El formato del correo electrónico no es válido.' })
  @IsNotEmpty()
  correo: string;

  @IsString()
  @IsOptional()
  telefono?: string;

  @IsString()
  @IsNotEmpty()
  @Length(8, 72)
  password: string;
}
