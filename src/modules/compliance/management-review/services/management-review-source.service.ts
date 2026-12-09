import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

type CountRow = { count: string };
type AnnualPlanRow = { status: string; activity_count: string };
type ResourceRow = {
  status: string;
  item_count: string;
  planned_total: string;
  executed_total: string;
};
type PolicyRow = { version_number: string; published_at: string };
type RiskRow = { count: string; reviewed_count: string };
type ParticipationRow = { training_count: string; committee_count: string };
type ArchiveRow = { document_count: string; managed_count: string };

@Injectable()
export class ManagementReviewSourceService {
  constructor(private readonly dataSource: DataSource) {}

  async capture(
    companyId: string,
    year: number,
  ): Promise<Record<string, unknown>> {
    const start = `${year}-01-01`;
    const end = `${year}-12-31`;
    const [
      standards,
      plan,
      resources,
      policy,
      risks,
      events,
      participation,
      archive,
    ] = await Promise.all([
      this.dataSource.query<CountRow[]>(
        `SELECT COUNT(sa.id)::text AS count
             FROM standard_assessments sa
             JOIN compliance_cycles cc ON cc.id = sa.cycle_id
            WHERE cc.company_id = $1 AND cc.year = $2
              AND sa.deleted_at IS NULL AND cc.deleted_at IS NULL`,
        [companyId, year],
      ),
      this.dataSource.query<AnnualPlanRow[]>(
        `SELECT p.status::text, COUNT(a.id)::text AS activity_count
             FROM sst_annual_plans p
             LEFT JOIN sst_annual_plan_activities a
               ON a.plan_id = p.id AND a.deleted_at IS NULL
            WHERE p.company_id = $1 AND p.year = $2 AND p.deleted_at IS NULL
            GROUP BY p.id`,
        [companyId, year],
      ),
      this.dataSource.query<ResourceRow[]>(
        `SELECT r.status::text, COUNT(i.id)::text AS item_count,
                  COALESCE(SUM(i.planned_amount), 0)::text AS planned_total,
                  COALESCE(SUM(i.executed_amount), 0)::text AS executed_total
             FROM sst_resource_allocations r
             LEFT JOIN sst_resource_allocation_items i
               ON i.allocation_id = r.id AND i.deleted_at IS NULL
            WHERE r.company_id = $1 AND r.year = $2 AND r.deleted_at IS NULL
            GROUP BY r.id`,
        [companyId, year],
      ),
      this.dataSource.query<PolicyRow[]>(
        `SELECT version_number::text, published_at::text
             FROM sst_policy_versions
            WHERE company_id = $1 AND status = 'published' AND deleted_at IS NULL
              AND effective_date <= $2
            ORDER BY version_number DESC LIMIT 1`,
        [companyId, end],
      ),
      this.dataSource.query<RiskRow[]>(
        `SELECT COUNT(id)::text AS count,
                  COUNT(id) FILTER (WHERE last_review_date BETWEEN $2 AND $3)::text AS reviewed_count
             FROM risk_assessments
            WHERE company_id = $1 AND deleted_at IS NULL`,
        [companyId, start, end],
      ),
      this.dataSource.query<CountRow[]>(
        `SELECT COUNT(id)::text AS count FROM work_events
            WHERE company_id = $1 AND deleted_at IS NULL
              AND COALESCE(occurred_on, diagnosis_received_on) BETWEEN $2 AND $3`,
        [companyId, start, end],
      ),
      this.dataSource.query<ParticipationRow[]>(
        `SELECT
             (SELECT COUNT(id) FROM sst_trainings
               WHERE company_id = $1 AND deleted_at IS NULL
                 AND scheduled_at >= $2::date AND scheduled_at < ($3::date + INTERVAL '1 day'))::text AS training_count,
             (SELECT COUNT(id) FROM copasst_periods
               WHERE company_id = $1 AND deleted_at IS NULL
                 AND term_starts_on <= $3 AND term_ends_on >= $2)::text AS committee_count`,
        [companyId, start, end],
      ),
      this.dataSource.query<ArchiveRow[]>(
        `SELECT COUNT(DISTINCT d.id)::text AS document_count,
                  COUNT(DISTINCT r.document_id)::text AS managed_count
             FROM evidence_documents d
             LEFT JOIN documentary_archive_records r
               ON r.document_id = d.id AND r.deleted_at IS NULL
            WHERE d.company_id = $1 AND d.validity_year = $2 AND d.deleted_at IS NULL`,
        [companyId, year],
      ),
    ]);

    return {
      captured_for_year: year,
      standards: {
        available: standards.length > 0,
        assessed_count: number(standards[0]?.count),
        applicable_total: 21,
        note: 'La preparación de estándares no equivale a cumplimiento.',
      },
      annual_plan: plan[0]
        ? {
            available: true,
            status: plan[0].status,
            activity_count: number(plan[0].activity_count),
          }
        : unavailable(),
      resources: resources[0]
        ? {
            available: true,
            status: resources[0].status,
            item_count: number(resources[0].item_count),
            planned_total: number(resources[0].planned_total),
            executed_total: number(resources[0].executed_total),
          }
        : unavailable(),
      policy: policy[0]
        ? {
            available: true,
            version: number(policy[0].version_number),
            published_at: policy[0].published_at,
          }
        : unavailable(),
      risks: {
        available: number(risks[0]?.count) > 0,
        assessment_count: number(risks[0]?.count),
        reviewed_in_year: number(risks[0]?.reviewed_count),
      },
      events: {
        available: true,
        registered_count: number(events[0]?.count),
        privacy_note:
          'Solo se incorpora un conteo agregado, sin diagnósticos ni relatos.',
      },
      participation_and_training: {
        available: Boolean(
          number(participation[0]?.training_count) ||
          number(participation[0]?.committee_count),
        ),
        training_count: number(participation[0]?.training_count),
        committee_period_count: number(participation[0]?.committee_count),
      },
      documentary_archive: {
        available: number(archive[0]?.document_count) > 0,
        document_count: number(archive[0]?.document_count),
        managed_count: number(archive[0]?.managed_count),
      },
    };
  }
}

function number(value: string | undefined): number {
  return Number(value ?? 0);
}

function unavailable() {
  return {
    available: false,
    state: 'Sin información registrada en Chronos',
  } as const;
}
