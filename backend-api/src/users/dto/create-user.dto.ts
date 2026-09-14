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

  activeBranchId?: string; // Sucursal activa elegida en el switcher del app
}
