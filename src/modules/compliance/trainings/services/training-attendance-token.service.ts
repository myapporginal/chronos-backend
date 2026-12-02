import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';

const LINK_VALIDITY_DAYS = 7;
const EARLY_CONFIRMATION_MINUTES = 30;

@Injectable()
export class TrainingAttendanceTokenService {
  generate(scheduledAt: Date): {
    token: string;
    tokenHash: string;
    expiresAt: Date;
  } {
    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date(scheduledAt);
    expiresAt.setUTCDate(expiresAt.getUTCDate() + LINK_VALIDITY_DAYS);
    return { token, tokenHash: this.hash(token), expiresAt };
  }

  hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  canConfirm(
    scheduledAt: Date,
    expiresAt: Date,
    revokedAt: Date | null,
    now = new Date(),
  ): boolean {
    const opensAt = new Date(scheduledAt);
    opensAt.setUTCMinutes(opensAt.getUTCMinutes() - EARLY_CONFIRMATION_MINUTES);
    return revokedAt === null && now >= opensAt && now <= expiresAt;
  }
}
