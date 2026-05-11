export const OBJECT_STORAGE = Symbol('OBJECT_STORAGE');

export interface ObjectStoragePort {
  uploadPublicObject(params: {
    bucket: string;
    key: string;
    body: Buffer;
  }): Promise<void>;
}
