const BASE_URL = 'https://test.api.amadeus.com';

export default async function handler(req, res) {
  try {
    const token = await getToken();
    const {
      departureDate = '2026-04-17',
      returnDate = '2026-05-06',
      adults = '2',
      nonStop = 'false'
    } = req.query || {};

    const params = new URLSearchParams({
      originLocationCode: 'ORK',
      destinationLocationCode: 'GRU',
      departureDate,
      returnDate,
      adults: String(adults),
      currencyCode: 'BRL',
      max: '10',
      nonStop: String(nonStop) === 'true' ? 'true' : 'false',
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
    return res.status(200).json({ ok:true, data: json });
  } catch (e) {
    return res.status(500).json({ ok:false, error:'unexpected_error', details: e.message });
  }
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
