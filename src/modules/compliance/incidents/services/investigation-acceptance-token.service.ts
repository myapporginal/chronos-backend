import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';

const ACCEPTANCE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class InvestigationAcceptanceTokenService {
  generate(now = new Date()): {
    token: string;
    tokenHash: string;
    expiresAt: Date;
  } {
    const token = randomBytes(32).toString('hex');
    return {
      token,
      tokenHash: this.hash(token),
      expiresAt: new Date(now.getTime() + ACCEPTANCE_WINDOW_MS),
    };
  }

  hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  isUsable(
    expiresAt: Date | null,
    usedAt: Date | null,
    now = new Date(),
  ): boolean {
    return Boolean(expiresAt && !usedAt && expiresAt.getTime() > now.getTime());
  }
}
