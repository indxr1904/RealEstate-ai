import { NextRequest, NextResponse } from 'next/server';

type TriggerCallPayload = {
  owner_name?: string;
  property_address?: string;
  lead_source?: string;
  agent_name?: string;
  phone_number?: string;
  country_code?: string;
  country_name?: string;
};

export async function POST(req: NextRequest) {
  try {
    const payload = (await req.json()) as TriggerCallPayload;
    const {
      owner_name,
      property_address,
      lead_source,
      phone_number,
      country_code,
      country_name,
    } = payload;

    const phone = phone_number?.trim();

    if (!phone) {
      return NextResponse.json({ error: 'Phone number is required.' }, { status: 400 });
    }

    if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
      return NextResponse.json(
        { error: 'Phone number must use E.164 format, for example +14155552671.' },
        { status: 400 }
      );
    }

    const apiKey = process.env.HOOMANLABS_API_KEY?.trim();
    const campaignId = process.env.HOOMANLABS_CAMPAIGN_ID?.trim();
    const agentId = process.env.HOOMANLABS_AGENT_ID?.trim();

    if (!apiKey || !campaignId || !agentId) {
      return NextResponse.json({ error: 'Hoomanlabs API Key, Campaign ID, or Agent ID not configured' }, { status: 500 });
    }

    // Trigger outbound call via Hoomanlabs CRM Outbound API
    const hoomanlabsResponse = await fetch('https://api.hoomanlabs.com/routes/v1/tasks', {
      method: 'POST',
      headers: {
        'Authorization': apiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        campaign: campaignId,
        agent: agentId,
        phone,
        start: 0,
        end: 2359,
        timezone: 'Asia/Kolkata',
        context: {
          owner_name: owner_name || 'Homeowner',
          property_address: property_address || 'your property',
          lead_source: lead_source || 'Real Estate Property Advisor',
          agent_name: 'Alex',
          phone_number: phone,
          country_code: country_code || '',
          country_name: country_name || ''
        }
      })
    });

    if (!hoomanlabsResponse.ok) {
      const errorText = await hoomanlabsResponse.text();
      console.error('Hoomanlabs Outbound API Error:', errorText);

      let providerMessage = 'Hoomanlabs rejected the outbound call request.';
      try {
        const providerError = JSON.parse(errorText) as { message?: string; error?: string };
        providerMessage = providerError.message || providerError.error || providerMessage;
      } catch {
        // Keep the safe fallback for non-JSON provider errors.
      }

      return NextResponse.json(
        { error: providerMessage },
        { status: hoomanlabsResponse.status }
      );
    }

    const data = await hoomanlabsResponse.json();
    return NextResponse.json({ success: true, data });

  } catch (error) {
    console.error('Trigger call error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
