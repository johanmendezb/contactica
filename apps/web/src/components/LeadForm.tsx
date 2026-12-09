'use client';

import { useRef, useState } from 'react';
import type { FormEvent } from 'react';

interface FieldView {
  name: string;
  label: string;
  type: 'text' | 'email' | 'phone' | 'select' | 'textarea' | 'checkbox';
  required: boolean;
  options: { value: string; label: string }[];
}

interface Props {
  siteId: string;
  formKey: string;
  formVersion: number;
  fields: FieldView[];
  consent: { version: number; html: string };
  successMessage: string | null;
  /** Feature flag `lead-form-v2` (ADR-0014), evaluated on the server. v1 is the default and the OFF behavior. */
  variant?: 'v1' | 'v2';
}

type Status = 'idle' | 'submitting' | 'success' | 'error';

const INPUT_TYPE: Record<string, string> = { text: 'text', email: 'email', phone: 'tel' };

/** Reads utm_* parameters so the lead keeps its campaign attribution. */
function readUtm(): Record<string, string> | undefined {
  const out: Record<string, string> = {};
  for (const [k, v] of new URLSearchParams(window.location.search)) if (k.startsWith('utm_')) out[k] = v.slice(0, 256);
  return Object.keys(out).length ? out : undefined;
}

export function LeadForm({ siteId, formKey, formVersion, fields, consent, successMessage, variant = 'v1' }: Props) {
  const [step, setStep] = useState<1 | 2>(1);
  const formEl = useRef<HTMLFormElement>(null);
  const twoStep = variant === 'v2';
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState('');
  // One Idempotency-Key per submit attempt. It is reused while the outcome of the last attempt is
  // unknown (network error, 5xx, 429) and the values are unchanged, so a retry cannot create a second lead.
  const attempt = useRef<{ key: string; fingerprint: string } | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (twoStep && step === 1) {
      // v2: the first submit gesture (button or Enter) only validates step 1 and moves on.
      if (formEl.current?.reportValidity()) setStep(2);
      return;
    }
    const data = new FormData(e.currentTarget);
    const values: Record<string, string | boolean> = {};
    for (const f of fields) {
      values[f.name] = f.type === 'checkbox' ? data.get(f.name) === 'on' : String(data.get(f.name) ?? '');
    }
    const honeypot = String(data.get('website') ?? '');
    const accepted = data.get('consent') === 'on';
    const fingerprint = JSON.stringify([values, accepted]);
    if (!attempt.current || attempt.current.fingerprint !== fingerprint) {
      attempt.current = { key: crypto.randomUUID(), fingerprint };
    }

    setStatus('submitting');
    setMessage('');
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': attempt.current.key },
        body: JSON.stringify({
          siteId,
          formKey,
          formVersion,
          fields: values,
          consent: { textVersion: consent.version, accepted },
          honeypot,
          sourceUrl: window.location.origin + window.location.pathname,
          utm: readUtm(),
        }),
      });
      if (res.status === 202) {
        attempt.current = null;
        setStatus('success');
        return;
      }
      if (res.status !== 429 && res.status < 500) attempt.current = null; // definitive rejection: next attempt is new
      setStatus('error');
      setMessage(res.status === 429 ? 'Demasiados intentos. Espera un momento e inténtalo de nuevo.' : 'Revisa los datos e inténtalo de nuevo.');
    } catch {
      setStatus('error');
      setMessage('No pudimos enviar tu solicitud. Inténtalo de nuevo.');
    }
  }

  if (status === 'success') {
    return (
      <div role="status" className="form-success">
        <h3>Recibimos tu solicitud</h3>
        {successMessage ? <p>{successMessage}</p> : null}
      </div>
    );
  }

  const renderField = (f: FieldView) => {
    const id = `${formKey}-${f.name}`;
    return (
      <div key={f.name} className={f.type === 'checkbox' ? 'field field-check' : 'field'}>
        {f.type === 'select' ? (
          <>
            <label htmlFor={id}>{f.label}</label>
            <select id={id} name={f.name} required={f.required} defaultValue="">
              <option value="" disabled>Selecciona una opción</option>
              {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </>
        ) : f.type === 'textarea' ? (
          <>
            <label htmlFor={id}>{f.label}</label>
            <textarea id={id} name={f.name} required={f.required} rows={4} />
          </>
        ) : f.type === 'checkbox' ? (
          <label htmlFor={id}><input id={id} name={f.name} type="checkbox" required={f.required} /> {f.label}</label>
        ) : (
          <>
            <label htmlFor={id}>{f.label}</label>
            <input id={id} name={f.name} type={INPUT_TYPE[f.type] ?? 'text'} required={f.required} autoComplete={f.type === 'email' ? 'email' : f.type === 'phone' ? 'tel' : undefined} />
          </>
        )}
      </div>
    );
  };

  // v2 splits the same fields into two steps: the first half of the plain fields, then the rest plus consent.
  const plain = fields.filter((f) => f.type !== 'checkbox');
  const firstStep = plain.slice(0, Math.ceil(plain.length / 2));
  const secondStep = fields.filter((f) => !firstStep.includes(f));

  const closing = (
    <>
      {/* Honeypot: invisible to people and assistive technology, tempting to bots. */}
      <div className="hp" aria-hidden="true">
        <label>Sitio web <input name="website" type="text" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <div className="field field-check">
        <label htmlFor={`${formKey}-consent`}>
          <input id={`${formKey}-consent`} name="consent" type="checkbox" required />{' '}
          <span className="consent-text" dangerouslySetInnerHTML={{ __html: consent.html }} />
        </label>
      </div>
      <button type="submit" className="btn" disabled={status === 'submitting'}>
        {status === 'submitting' ? 'Enviando...' : 'Enviar'}
      </button>
    </>
  );

  return (
    <form ref={formEl} onSubmit={onSubmit} className="lead-form" noValidate={false} data-testid="lead-form" data-variant={variant}>
      {twoStep ? (
        <>
          <fieldset hidden={step !== 1} className="step" data-step="1">
            <legend>Paso 1 de 2: tus datos</legend>
            {firstStep.map(renderField)}
            <button type="submit" className="btn">Siguiente</button>
          </fieldset>
          <fieldset hidden={step !== 2} className="step" data-step="2">
            <legend>Paso 2 de 2: confirma</legend>
            {secondStep.map(renderField)}
            {closing}
          </fieldset>
        </>
      ) : (
        <>
          {fields.map(renderField)}
          {closing}
        </>
      )}
      <p role="alert" className="form-error">{status === 'error' ? message : ''}</p>
    </form>
  );
}
