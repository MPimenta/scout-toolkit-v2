import { createHash } from 'node:crypto';

/** The activity fields a review of the risks reads. Two activities with the same fingerprint read the same. */
export interface FingerprintFields {
  name: string;
  physical_risk_level: string | null;
  physical_risk: string | null;
  physical_mitigation: string | null;
  psychological_risk_level: string | null;
  psychological_risk: string | null;
  psychological_mitigation: string | null;
}

export function reviewFingerprint(fields: FingerprintFields): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        fields.name,
        fields.physical_risk_level,
        fields.physical_risk,
        fields.physical_mitigation,
        fields.psychological_risk_level,
        fields.psychological_risk,
        fields.psychological_mitigation,
      ])
    )
    .digest('hex');
}
