import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { EvidenceVersion } from '@modules/evidence/entities/evidence-version.entity';
import type { SstPolicyVersion } from '../entities/sst-policy-version.entity';
import type { PolicyPublicationSnapshot } from '../sst-policy.types';

@Injectable()
export class SstPolicySnapshotService {
  build(
    policy: SstPolicyVersion,
    evidence: EvidenceVersion,
  ): PolicyPublicationSnapshot {
    return {
      policyVersionId: policy.id,
      companyId: policy.companyId,
      version: policy.versionNumber,
      sourceType: policy.sourceType,
      title: policy.title,
      body: policy.body,
      effectiveDate: policy.effectiveDate,
      confirmations: {
        companySpecific: policy.companySpecificConfirmed,
        scope: policy.scopeConfirmed,
        hazardControl: policy.hazardControlConfirmed,
        workerProtection: policy.workerProtectionConfirmed,
        legalCompliance: policy.legalComplianceConfirmed,
      },
      signedEvidence: {
        documentId: evidence.documentId,
        versionId: evidence.id,
        contentHash: evidence.contentHash,
      },
    };
  }

  hash(snapshot: PolicyPublicationSnapshot): string {
    return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
  }
}
