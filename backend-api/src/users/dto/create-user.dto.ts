export class CreateUserDto {
  dniNumber: string;

  name: string;

  lastname: string;

  password: string;

  birthdate: Date;

  phone: string;

  gender: string;

  photo?: string; // Propiedad opcional

  email: string;

  role: string;

  status?: string; // Opcional, con valor predeterminado manejado en la entidad
}
