import { supabase } from '@/utils/supabase';
import TriggerCallForm from '@/components/TriggerCallForm';
import styles from './page.module.css';

export const revalidate = 0;

type CallRecord = {
  call_id: string;
  created_at: string;
  owner_name: string | null;
  property_address: string | null;
  phone_number?: string | null;
  country_name?: string | null;
  lead_source: string | null;
  agent_name: string | null;
  transcript: string | null;
  summary?: string | null;
  qualified: 'yes' | 'no' | 'maybe' | null;
  sell_timeline: string | null;
  motivation: string | null;
  objections: string | null;
  follow_up_required: boolean | null;
  call_sentiment: 'positive' | 'neutral' | 'negative' | null;
  connected?: boolean | null;
  duration_seconds?: number | null;
  end_reason?: string | null;
  recording_url?: string | null;
};

const titleCase = (value?: string | null) =>
  value ? value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) : 'Not captured';

const formatDuration = (seconds?: number | null) => {
  if (!seconds) return '—';
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${remainder.toString().padStart(2, '0')}`;
};

export default async function Dashboard() {
  const { data, error } = await supabase
    .from('calls')
    .select('*')
    .order('created_at', { ascending: false });

  const calls = (data || []) as CallRecord[];
  const totalCalls = calls.length;
  const connectedCalls = calls.filter((call) => call.connected !== false).length;
  const qualifiedCalls = calls.filter((call) => call.qualified === 'yes').length;
  const followUps = calls.filter((call) => call.follow_up_required).length;
  const qualifiedRate = totalCalls ? Math.round((qualifiedCalls / totalCalls) * 100) : 0;
  const connectedRate = totalCalls ? Math.round((connectedCalls / totalCalls) * 100) : 0;

  return (
    <main className={styles.dashboard}>
      <header className={styles.header}>
        <div className={styles.brand}>
          <div className={styles.brandMark}>A</div>
          <div>
            <strong>EstateVoice</strong>
            <span>RealEstate Agent</span>
          </div>
        </div>
        <div className={styles.headerStatus}>
          <span className={styles.liveDot} />
          Outbound agent live
        </div>
      </header>

      <section className={styles.hero}>
        <div>
          <p className={styles.kicker}>Real estate operations</p>
          <h1>Property advisor dashboard</h1>
          <p>Qualify homeowners, review conversations, and move promising opportunities forward.</p>
        </div>
        <div className={styles.dateChip}>
          <span>Today</span>
          <strong>{new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date())}</strong>
        </div>
      </section>

      <section className={styles.metrics} aria-label="Call performance">
        <article className={styles.metricCard}>
          <div className={`${styles.metricIcon} ${styles.purple}`}>↗</div>
          <div><span>Total calls</span><strong>{totalCalls}</strong><small>All recorded conversations</small></div>
        </article>
        <article className={styles.metricCard}>
          <div className={`${styles.metricIcon} ${styles.green}`}>✓</div>
          <div><span>Connected</span><strong>{connectedRate}%</strong><small>{connectedCalls} successful connections</small></div>
        </article>
        <article className={styles.metricCard}>
          <div className={`${styles.metricIcon} ${styles.blue}`}>◆</div>
          <div><span>Qualified rate</span><strong>{qualifiedRate}%</strong><small>{qualifiedCalls} sales-ready leads</small></div>
        </article>
        <article className={styles.metricCard}>
          <div className={`${styles.metricIcon} ${styles.orange}`}>◷</div>
          <div><span>Follow-ups</span><strong>{followUps}</strong><small>Require advisor attention</small></div>
        </article>
      </section>

      <section className={styles.workspace}>
        <div className={styles.callsPanel}>
          <div className={styles.sectionHeader}>
            <div>
              <p className={styles.kicker}>Conversation intelligence</p>
              <h2>Recent calls</h2>
            </div>
            <span className={styles.recordCount}>{totalCalls} records</span>
          </div>

          {error && (
            <div className={styles.errorState}>
              <strong>Calls could not be loaded</strong>
              <span>Check the Supabase project URL and database schema.</span>
            </div>
          )}

          {!error && calls.length === 0 && (
            <div className={styles.emptyState}>
              <div>◌</div>
              <h3>No conversations yet</h3>
              <p>Start an advisor call and the transcript and qualification analysis will appear here.</p>
            </div>
          )}

          <div className={styles.callList}>
            {calls.map((call) => (
              <article className={styles.callCard} key={call.call_id}>
                <div className={styles.callTopline}>
                  <div className={styles.person}>
                    <div className={styles.avatar}>{(call.owner_name || 'H').charAt(0).toUpperCase()}</div>
                    <div className={styles.personDetails}>
                      <h3>{call.owner_name || 'Unknown homeowner'}</h3>
                      <p
                        className={styles.addressText}
                        title={call.property_address || 'Property address unavailable'}
                        aria-label={call.property_address || 'Property address unavailable'}
                      >
                        {call.property_address || 'Property address unavailable'}
                      </p>
                    </div>
                  </div>
                  <div className={styles.badges}>
                    <span className={`${styles.badge} ${call.connected === false ? styles.badgeDanger : styles.badgeConnected}`}>
                      {call.connected === false ? 'Not connected' : 'Connected'}
                    </span>
                    <span className={`${styles.badge} ${call.qualified === 'yes' ? styles.badgeSuccess : call.qualified === 'no' ? styles.badgeDanger : styles.badgeWarning}`}>
                      {call.qualified ? `${titleCase(call.qualified)} lead` : 'Pending analysis'}
                    </span>
                  </div>
                </div>

                <div className={styles.callMeta}>
                  <span><small>Phone</small>{call.phone_number || '—'}</span>
                  <span><small>Source</small>{call.lead_source || '—'}</span>
                  <span><small>Duration</small>{formatDuration(call.duration_seconds)}</span>
                  <span><small>Called</small>{new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(call.created_at))}</span>
                </div>

                {call.summary && (
                  <div className={styles.summary}>
                    <strong>AI summary</strong>
                    <p>{call.summary}</p>
                  </div>
                )}

                <div className={styles.analysisGrid}>
                  <div><span>Timeline</span><strong>{titleCase(call.sell_timeline)}</strong></div>
                  <div><span>Motivation</span><strong>{titleCase(call.motivation)}</strong></div>
                  <div><span>Sentiment</span><strong>{titleCase(call.call_sentiment)}</strong></div>
                  <div><span>Follow-up</span><strong>{call.follow_up_required ? 'Required' : 'Not required'}</strong></div>
                </div>

                {call.objections && (
                  <p className={styles.objection}><strong>Objections:</strong> {call.objections}</p>
                )}

                <div className={styles.callActions}>
                  {call.transcript && (
                    <details className={styles.transcript}>
                      <summary>View full transcript <span>⌄</span></summary>
                      <div>{call.transcript}</div>
                    </details>
                  )}
                  {call.recording_url && (
                    <a href={call.recording_url} target="_blank" rel="noreferrer">Listen to recording ↗</a>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>

        <aside><TriggerCallForm /></aside>
      </section>
    </main>
  );
}
