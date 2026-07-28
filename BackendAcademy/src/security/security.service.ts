import { Injectable, Logger } from '@nestjs/common';
import { createHmac, randomBytes } from 'crypto';
import { loadEnv } from '../config/env.schema';

export interface SignedUrl {
  url: string;
  signature: string;
  expiresAt: Date;
  token: string;
}

@Injectable()
export class SecurityService {
  private readonly logger = new Logger(SecurityService.name);
  private readonly config = loadEnv();

  generateSignedUrl(resourcePath: string, userId: string): SignedUrl {
    const expiresAt = new Date(Date.now() + this.config.SIGNED_URL_TTL_SECONDS * 1000);
    const token = randomBytes(16).toString('hex');
    const expiryTimestamp = expiresAt.getTime().toString();

    const message = `${resourcePath}:${userId}:${expiryTimestamp}:${token}`;
    const signature = createHmac('sha256', this.config.SIGNED_URL_SECRET)
      .update(message)
      .digest('hex');

    const url = `/api/reports/download?path=${encodeURIComponent(resourcePath)}&expires=${expiryTimestamp}&token=${token}&sig=${signature}`;

    this.logger.log(`Signed URL generated for ${resourcePath} (user: ${userId}, expires: ${expiresAt.toISOString()})`);

    return { url, signature, expiresAt, token };
  }

  verifySignedUrl(
    resourcePath: string,
    userId: string,
    expiryTimestamp: string,
    token: string,
    signature: string,
  ): boolean {
    const now = Date.now();
    if (now > parseInt(expiryTimestamp, 10)) {
      this.logger.warn(`Signed URL expired for ${resourcePath}`);
      return false;
    }

    const message = `${resourcePath}:${userId}:${expiryTimestamp}:${token}`;
    const expectedSignature = createHmac('sha256', this.config.SIGNED_URL_SECRET)
      .update(message)
      .digest('hex');

    const isValid = signature === expectedSignature;
    if (!isValid) {
      this.logger.warn(`Invalid signature for signed URL: ${resourcePath}`);
    }

    return isValid;
  }
}
