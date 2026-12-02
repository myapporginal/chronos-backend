import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';

const ACTIVATION_WINDOW_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class ActivationTokenService {
  generate(now = new Date()): {
    token: string;
    tokenHash: string;
    expiresAt: Date;
  } {
    const token = randomBytes(32).toString('hex');
    return {
      token,
      tokenHash: this.hash(token),
      expiresAt: new Date(now.getTime() + ACTIVATION_WINDOW_MS),
    };
  }

  hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  isUsable(expiresAt: Date, usedAt: Date | null, now = new Date()): boolean {
    return !usedAt && expiresAt.getTime() > now.getTime();
  }
}
