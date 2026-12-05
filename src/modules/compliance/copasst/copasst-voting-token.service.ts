import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';

@Injectable()
export class CopasstVotingTokenService {
  generate(now = new Date()): {
    token: string;
    tokenHash: string;
    generatedAt: Date;
  } {
    const token = randomBytes(32).toString('hex');
    return { token, tokenHash: this.hash(token), generatedAt: now };
  }

  hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
