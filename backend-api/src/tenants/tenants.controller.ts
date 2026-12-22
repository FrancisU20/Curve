import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  ParseUUIDPipe,
  Delete,
  ForbiddenException,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Public } from 'src/auth/public.decorator';
import { Roles } from 'src/auth/roles.decorator';
import { RolesGuard } from 'src/auth/roles.guard';
import { DatabaseAuthorizedRequest } from 'src/auth/authenticated-request';
import { TenantsService } from './tenants.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';

@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  // Crear un tenant nuevo y listar todos los tenants son operaciones de
  // plataforma, no de administración DENTRO de un tenant — no hay todavía
  // un rol de superadmin (fuera de alcance del MVP actual). Quedan
  // protegidas solo por JWT hasta que ese rol exista; no se puede aplicar
  // RolesGuard porque exige un X-Tenant-Id cuyo admin sea dueño del
  // recurso, y aquí el recurso es "todos los tenants" o "uno que no existe
  // todavía".
  @Post()
  create(@Body() createTenantDto: CreateTenantDto) {
    return this.tenantsService.create(createTenantDto);
  }

  @Get()
  findAll() {
    return this.tenantsService.findAll();
  }

  // Público: la página de verificación de carnet (QR, sin sesión) y el
  // branding dinámico del PDF nutricional necesitan el nombre del tenant
  // sin exigir login. Solo expone nombre/color/timezone — no hay dato
  // sensible en un tenant.
  @Public()
  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.tenantsService.findOne(id);
  }

  @Patch(':id')
  @Roles('admin')
  @UseGuards(RolesGuard)
  update(
    @Param('id') id: string,
    @Body() updateTenantDto: UpdateTenantDto,
    @Req() req: DatabaseAuthorizedRequest,
  ) {
    // RolesGuard solo comprueba que quien llama es admin DEL TENANT
    // declarado en X-Tenant-Id — no que ese tenant sea el mismo :id que se
    // está editando. Sin este chequeo, un admin de un tenant podría editar
    // los datos de otro con solo cambiar el id de la URL.
    if (req.tenantId !== id) {
      throw new ForbiddenException(
        'No puedes editar un tenant distinto al tuyo.',
      );
    }
    return this.tenantsService.update(id, updateTenantDto);
  }

  @Delete(':id')
  @Roles('admin')
  @UseGuards(RolesGuard)
  remove(@Param('id') id: string, @Req() req: DatabaseAuthorizedRequest) {
    if (req.tenantId !== id) {
      throw new ForbiddenException(
        'No puedes eliminar un tenant distinto al tuyo.',
      );
    }
    return this.tenantsService.remove(id);
  }
}
