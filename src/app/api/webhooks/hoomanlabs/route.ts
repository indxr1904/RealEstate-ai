import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { supabase } from '@/utils/supabase';

type TranscriptEntry = {
  role?: string;
  content?: string;
  timestamp?: string;
};

type AnalysisResults = {
  summary?: string;
  qualified?: string;
  sell_timeline?: string;
  motivation?: string;
  objections?: string;
  follow_up_required?: boolean;
  call_sentiment?: string;
};

type HoomanlabsWebhook = {
  type?: string;
  call_id?: string;
  callSid?: string;
  conversationId?: string;
  caller?: string;
  callee?: string;
  connected?: boolean;
  duration?: number;
  beginTimestamp?: string;
  transcript?: TranscriptEntry[] | string;
  analysis?: AnalysisResults | { results?: AnalysisResults };
  dynamic_variables?: Record<string, unknown>;
  context?: Record<string, unknown>;
  callInfo?: {
    callSid?: string;
    endReason?: string;
    recording?: string;
  };
  owner_name?: string;
  property_address?: string;
  lead_source?: string;
  agent_name?: string;
};

function toUuid(value: string) {
  const hash = createHash('sha256').update(value).digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-5${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

function formatTranscript(transcript: HoomanlabsWebhook['transcript']) {
  if (typeof transcript === 'string') return transcript;
  if (!Array.isArray(transcript)) return '';

  return transcript
    .filter((entry) => entry.content)
    .map((entry) => `${entry.role || 'unknown'}: ${entry.content}`)
    .join('\n');
}

function enumValue<T extends string>(value: string | undefined, allowed: readonly T[]) {
  return allowed.includes(value as T) ? (value as T) : null;
}

// Helper to validate Hoomanlabs webhook signature (stub for now, needs their exact header)
function validateSignature(req: NextRequest) {
  const secret = process.env.HOOMANLABS_WEBHOOK_SECRET;
  if (!secret) return true; // Skip if no secret set
  
  // TODO: implement actual crypto validation based on Hoomanlabs docs
  // const signature = req.headers.get('x-hoomanlabs-signature');
  return true;
}

export async function POST(req: NextRequest) {
  try {
    if (!validateSignature(req)) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    const payload = (await req.json()) as HoomanlabsWebhook;
    const providerCallId =
      payload.callSid || payload.callInfo?.callSid || payload.conversationId || payload.call_id;

    console.log('Received Hoomanlabs webhook:', {
      type: payload.type,
      callSid: providerCallId,
      conversationId: payload.conversationId,
    });

    if (!providerCallId) {
      return NextResponse.json({ error: 'Webhook is missing a call identifier' }, { status: 400 });
    }

    const nestedAnalysis = payload.analysis as { results?: AnalysisResults } | undefined;
    const analysis = nestedAnalysis?.results || (payload.analysis as AnalysisResults | undefined) || {};
    const variables = payload.context || payload.dynamic_variables || {};

    const coreCallRecord = {
      call_id: toUuid(providerCallId),
      transcript: formatTranscript(payload.transcript),
      owner_name: payload.owner_name || variables.owner_name,
      property_address: payload.property_address || variables.property_address,
      lead_source: payload.lead_source || variables.lead_source,
      agent_name: payload.agent_name || variables.agent_name,
      qualified: enumValue(analysis.qualified, ['yes', 'no', 'maybe'] as const),
      sell_timeline: enumValue(
        analysis.sell_timeline,
        ['asap', '3_to_6_months', '6_to_12_months', 'just_exploring'] as const
      ),
      motivation: analysis.motivation || null,
      objections: analysis.objections?.trim() || null,
      follow_up_required: analysis.follow_up_required ?? null,
      call_sentiment: enumValue(
        analysis.call_sentiment,
        ['positive', 'neutral', 'negative'] as const
      ),
    };

    const enrichedCallRecord = {
      ...coreCallRecord,
      phone_number: payload.callee || variables.phone_number,
      country_code: variables.country_code || null,
      country_name: variables.country_name || null,
      provider_call_id: providerCallId,
      conversation_id: payload.conversationId || null,
      connected: payload.connected ?? null,
      duration_seconds: payload.duration || null,
      started_at: payload.beginTimestamp || null,
      end_reason: payload.callInfo?.endReason || null,
      recording_url: payload.callInfo?.recording || null,
      summary: analysis.summary || null,
    };

    let { error } = await supabase
      .from('calls')
      .upsert([enrichedCallRecord], { onConflict: 'call_id' });

    // Preserve core call data if the user has not run the latest additive schema migration yet.
    if (error && (error.code === 'PGRST204' || /column|schema cache/i.test(error.message))) {
      console.warn('Supabase schema is missing dashboard columns; saving core call fields only.');
      ({ error } = await supabase
        .from('calls')
        .upsert([coreCallRecord], { onConflict: 'call_id' }));
    }

    if (error) {
      console.error('Error saving to Supabase:', error);
      return NextResponse.json({ error: 'Failed to save data' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Webhook error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
