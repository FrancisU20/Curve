export const OBJECT_STORAGE = Symbol('OBJECT_STORAGE');

export interface ObjectStoragePort {
  uploadObject(params: {
    bucket: string;
    key: string;
    body: Buffer;
  }): Promise<void>;
}
