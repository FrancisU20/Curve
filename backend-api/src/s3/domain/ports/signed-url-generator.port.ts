export const SIGNED_URL_GENERATOR = Symbol('SIGNED_URL_GENERATOR');

export interface SignedUrlGeneratorPort {
  generate(params: {
    bucket: string;
    key: string;
    expiration: number;
  }): Promise<string>;
}
