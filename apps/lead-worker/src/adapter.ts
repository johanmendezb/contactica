import { CrmHttpError, CrmTimeoutError } from './classify.js';

/** What the worker sends to the CRM. The submission id is the CRM external id. */
export interface CrmLead {
  submissionId: string;
  site: string;
  formKey: string;
  formVersion: number;
  payload: unknown;
  consentTextVersion: number;
  consentGivenAt: string;
  sourceUrl: string | null;
  utm: unknown;
}

export interface CrmResult {
  externalId: string;
  httpStatus: number;
}

/** Port: swap the HTTP implementation for any real CRM without touching the worker. */
export interface CrmAdapter {
  upsertLead(lead: CrmLead): Promise<CrmResult>;
}

export class HttpCrmAdapter implements CrmAdapter {
  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
    private readonly timeoutMs: number,
  ) {}

  async upsertLead(lead: CrmLead): Promise<CrmResult> {
    const url = `${this.baseUrl.replace(/\/$/, '')}/leads/${encodeURIComponent(lead.submissionId)}`;
    let res: Response;
    try {
      res = await fetch(url, {
        method: 'PUT',
        headers: { authorization: `Bearer ${this.apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify(lead),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (err) {
      if (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
        throw new CrmTimeoutError();
      }
      throw err;
    }
    if (!res.ok) {
      await res.body?.cancel();
      throw new CrmHttpError(res.status);
    }
    let externalId = lead.submissionId;
    try {
      const body = (await res.json()) as { externalId?: unknown };
      if (typeof body.externalId === 'string') externalId = body.externalId;
    } catch {
      // body is optional; the submission id is the external id by contract
    }
    return { externalId, httpStatus: res.status };
  }
}
