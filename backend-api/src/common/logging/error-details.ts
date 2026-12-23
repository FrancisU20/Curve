export interface ErrorDetails {
  name: string;
  message?: string;
  stack?: string;
  status?: number;
  code?: string;
  awsRequestId?: string;
}
