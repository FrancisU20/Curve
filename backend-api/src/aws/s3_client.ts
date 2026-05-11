import { S3Client } from '@aws-sdk/client-s3';

const s3_Client = new S3Client({
  region: process.env.AWS_REGION ?? 'us-east-2',
});

export default s3_Client;
