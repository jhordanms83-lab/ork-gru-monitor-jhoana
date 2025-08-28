const BASE_URL = 'https://test.api.amadeus.com';

export default async function handler(req, res) {
  try {
    const token = await getToken();
    const params = new URLSearchParams({
      originLocationCode: 'ORK',
      destinationLocationCode: 'GRU',
      departureDate: '2026-04-17',
      returnDate: '2026-05-06',
      adults: '2',
      currencyCode: 'BRL',
      max: '10',
      nonStop: 'false',
      sort: 'PRICE'
    });
    const r = await fetch(`${BASE_URL}/v2/shopping/flight-offers?` + params.toString(), {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!r.ok) {
      const t = await r.text();
      return res.status(r.status).json({ ok:false, error:'amadeus_search_failed', details: t });
    }
    const json = await r.json();
    const best = extractBestPrice(json);
    const target = Number(process.env.TARGET_PRICE_BRL || '0');
    if (best != null && target > 0 && best <= target) {
      await maybeSendEmail(best);
    }
    return res.status(200).json({ ok:true, best });
  } catch (e) {
    return res.status(500).json({ ok:false, error:'unexpected_error', details: e.message });
  }
}

function extractBestPrice(apiResponse) {
  const offers = Array.isArray(apiResponse?.data) ? apiResponse.data : [];
  const prices = offers.map(o => Number(o?.price?.grandTotal)).filter(n => !Number.isNaN(n));
  if (prices.length === 0) return null;
  return Math.min(...prices);
}

async function maybeSendEmail(best) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.ALERT_EMAIL;
  if (!key || !to) return;
  const payload = {
    from: 'Alertas Voos <alerts@seu-dominio.com>',
    to,
    subject: 'Preço-alvo atingido (ORK ⇄ GRU)',
    html: `<p>Melhor tarifa: <strong>BRL ${best}</strong></p>
           <p>Datas: ORK→GRU 17/04/2026 · GRU→ORK 06/05/2026 (2 adultos)</p>`,
  };
  await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

async function getToken() {
  const id = process.env.AMADEUS_CLIENT_ID;
  const secret = process.env.AMADEUS_CLIENT_SECRET;
  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: id,
    client_secret: secret,
  });
  const r = await fetch(`${BASE_URL}/v1/security/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body
  });
  if (!r.ok) throw new Error('Failed to obtain Amadeus token');
  const json = await r.json();
  return json.access_token;
}
