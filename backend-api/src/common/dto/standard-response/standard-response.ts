type StandardResponseData<T> = T | any;

export class StandardResponse<T> {
  success: boolean; // Indica si la operación fue exitosa
  message: string; // Mensaje descriptivo de la operación
  data: StandardResponseData<T>; // Datos de la respuesta
  statusCode: number; // Código de estado HTTP
  log?: unknown; // Información adicional o logs (opcional)

  constructor(
    success: boolean,
    message: string,
    data: StandardResponseData<T> = null,
    statusCode: number = 200,
    log: unknown = null,
  ) {
    this.success = success;
    this.message = message;
    this.data = data;
    this.statusCode = statusCode;
    this.log = log;
  }
}
