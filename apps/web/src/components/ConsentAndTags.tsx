'use client';

import Script from 'next/script';
import { useEffect, useState } from 'react';

const STORAGE_KEY = 'contactica.consent.v1';
type Choice = 'granted' | 'denied' | null;

function readChoice(): Choice {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    return v === 'granted' || v === 'denied' ? v : null;
  } catch {
    return null;
  }
}

/**
 * Consent banner plus the only place third-party tags are loaded (ADR-0010). GTM is injected through
 * next/script afterInteractive, and only after the visitor accepts and a container id is configured.
 * Consent Mode v2 defaults are set to denied first, then updated to granted in the same script.
 */
export function ConsentAndTags({ gtmId }: { gtmId: string }) {
  const [choice, setChoice] = useState<Choice>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setChoice(readChoice());
    setReady(true);
  }, []);

  function decide(value: Exclude<Choice, null>) {
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch {
      /* storage blocked: the choice lasts for this page view only */
    }
    setChoice(value);
  }

  const loadGtm = choice === 'granted' && /^GTM-[A-Z0-9]+$/.test(gtmId);

  return (
    <>
      {ready && choice === null ? (
        <div role="dialog" aria-modal="false" aria-labelledby="consent-title" className="consent">
          <p id="consent-title">Usamos cookies de analítica y marketing solo si lo aceptas. Puedes cambiar tu decisión borrando los datos del sitio.</p>
          <div className="consent-actions">
            <button type="button" className="btn" onClick={() => decide('granted')}>Aceptar</button>
            <button type="button" className="btn btn-secondary" onClick={() => decide('denied')}>Rechazar</button>
          </div>
        </div>
      ) : null}
      {loadGtm ? (
        <Script id="gtm" strategy="afterInteractive">
          {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}
gtag('consent','default',{ad_storage:'denied',analytics_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
gtag('consent','update',{ad_storage:'granted',analytics_storage:'granted',ad_user_data:'granted',ad_personalization:'granted'});
(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtmId}');`}
        </Script>
      ) : null}
    </>
  );
}
