import { Injectable, Logger } from '@nestjs/common';
import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';

const MS_DOMAINS = new Set([
  'hotmail.com', 'hotmail.es', 'hotmail.co.uk', 'hotmail.com.ar', 'hotmail.com.mx',
  'outlook.com', 'outlook.es', 'outlook.com.mx', 'outlook.com.ar',
  'live.com',    'live.com.mx', 'live.co.uk',
  'msn.com',
]);

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);
  private readonly sns = new SNSClient({ region: process.env.AWS_REGION ?? 'us-east-2' });

  isMicrosoftEmail(email: string): boolean {
    const domain = email.split('@')[1]?.toLowerCase();
    return domain ? MS_DOMAINS.has(domain) : false;
  }

  generateOtp(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  formatPhone(phone: string): string {
    if (phone.startsWith('+')) return phone;
    if (phone.startsWith('0')) return '+593' + phone.slice(1);
    return phone;
  }

  maskPhone(phone: string): string {
    const e164 = this.formatPhone(phone);
    return e164.length > 4 ? `${e164.slice(0, 4)}...${e164.slice(-4)}` : e164;
  }

  async sendSms(phone: string, message: string): Promise<void> {
    const formattedPhone = this.formatPhone(phone);
    const result = await this.sns.send(
      new PublishCommand({
        PhoneNumber: formattedPhone,
        Message: message,
        MessageAttributes: {
          'AWS.SNS.SMS.SMSType': { DataType: 'String', StringValue: 'Transactional' },
        },
      }),
    );
    this.logger.log(`SMS published to ${this.maskPhone(formattedPhone)} with MessageId ${result.MessageId}`);
  }
}
