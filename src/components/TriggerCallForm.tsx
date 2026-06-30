'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  getCountries,
  getCountryCallingCode,
  isValidPhoneNumber,
  type CountryCode,
} from 'libphonenumber-js/min';
import styles from './TriggerCallForm.module.css';

type CountryOption = {
  code: CountryCode;
  name: string;
  dialCode: string;
  label: string;
};

const displayNames = new Intl.DisplayNames(['en'], { type: 'region' });
const countries: CountryOption[] = getCountries()
  .map((code) => {
    const name = displayNames.of(code) || code;
    const dialCode = `+${getCountryCallingCode(code)}`;
    return { code, name, dialCode, label: `${name} (${dialCode})` };
  })
  .sort((a, b) => a.name.localeCompare(b.name));

const defaultCountry = countries.find((country) => country.code === 'IN') || countries[0];

const leadSources = [
  'Real Estate Property Advisor',
  'Website enquiry',
  'Home valuation request',
  'Property portal',
  'Social media campaign',
  'Client referral',
  'CRM lead',
  'Outbound prospecting',
];

export default function TriggerCallForm() {
  const router = useRouter();
  const [selectedCountry, setSelectedCountry] = useState(defaultCountry);
  const [countryQuery, setCountryQuery] = useState(defaultCountry.label);
  const [localNumber, setLocalNumber] = useState('');
  const [formData, setFormData] = useState({
    owner_name: '',
    property_address: '',
    lead_source: leadSources[0],
  });
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const internationalNumber = useMemo(() => {
    if (localNumber.trim().startsWith('+')) {
      return `+${localNumber.replace(/\D/g, '')}`;
    }

    const nationalNumber = localNumber.replace(/\D/g, '').replace(/^0+/, '');
    return nationalNumber ? `${selectedCountry.dialCode}${nationalNumber}` : '';
  }, [localNumber, selectedCountry]);

  const handleCountryChange = (value: string) => {
    setCountryQuery(value);
    const match = countries.find(
      (country) => country.label.toLowerCase() === value.toLowerCase()
    );
    if (match) setSelectedCountry(match);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setStatus('loading');
    setMessage('');

    if (!internationalNumber || !isValidPhoneNumber(internationalNumber)) {
      setStatus('error');
      setMessage(`Enter a valid ${selectedCountry.name} phone number.`);
      return;
    }

    try {
      const response = await fetch('/api/calls/trigger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          phone_number: internationalNumber,
          country_code: selectedCountry.code,
          country_name: selectedCountry.name,
        }),
      });

      const result = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        setMessage(result?.error || 'The call could not be started.');
        setStatus('error');
        return;
      }

      setStatus('success');
      setMessage(`Call queued successfully for ${internationalNumber}.`);
      router.refresh();
    } catch {
      setMessage('Could not reach the server. Please try again.');
      setStatus('error');
    }
  };

  return (
    <section className={styles.panel} aria-labelledby="new-call-title">
      <div className={styles.headingRow}>
        <div className={styles.icon} aria-hidden="true">↗</div>
        <div>
          <p className={styles.eyebrow}>Outbound workflow</p>
          <h2 id="new-call-title">Start a new call</h2>
        </div>
      </div>

      <form className={styles.form} onSubmit={handleSubmit}>
        <label>
          <span>Homeowner name</span>
          <input
            type="text"
            placeholder="Alice Johnson"
            value={formData.owner_name}
            onChange={(event) => setFormData({ ...formData, owner_name: event.target.value })}
            autoComplete="name"
            required
          />
        </label>

        <label>
          <span>Property address</span>
          <input
            type="text"
            placeholder="144 Market Street, Austin, TX"
            value={formData.property_address}
            onChange={(event) => setFormData({ ...formData, property_address: event.target.value })}
            autoComplete="street-address"
            required
          />
        </label>

        <div className={styles.phoneGroup}>
          <label className={styles.countryField}>
            <span>Country or calling code</span>
            <input
              type="search"
              list="country-calling-codes"
              value={countryQuery}
              onChange={(event) => handleCountryChange(event.target.value)}
              onBlur={() => setCountryQuery(selectedCountry.label)}
              placeholder="Search country or code"
              autoComplete="country-name"
              required
            />
            <datalist id="country-calling-codes">
              {countries.map((country) => (
                <option key={country.code} value={country.label} />
              ))}
            </datalist>
          </label>

          <label className={styles.numberField}>
            <span>Phone number</span>
            <div className={styles.phoneInput}>
              <strong>{selectedCountry.dialCode}</strong>
              <input
                type="tel"
                placeholder="98765 43210"
                value={localNumber}
                onChange={(event) => setLocalNumber(event.target.value)}
                autoComplete="tel-national"
                required
              />
            </div>
          </label>
        </div>

        <p className={styles.phonePreview}>
          International format: <strong>{internationalNumber || selectedCountry.dialCode}</strong>
        </p>

        <label>
          <span>Lead source / campaign</span>
          <select
            value={formData.lead_source}
            onChange={(event) => setFormData({ ...formData, lead_source: event.target.value })}
          >
            {leadSources.map((source) => <option key={source}>{source}</option>)}
          </select>
        </label>

        <button className={styles.submitButton} type="submit" disabled={status === 'loading'}>
          <span>{status === 'loading' ? 'Queuing call…' : 'Start advisor call'}</span>
          <span aria-hidden="true">→</span>
        </button>

        {message && (
          <p className={`${styles.status} ${status === 'error' ? styles.error : styles.success}`} aria-live="polite">
            {message}
          </p>
        )}
      </form>
    </section>
  );
}
