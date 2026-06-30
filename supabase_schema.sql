-- Enums for Call Analysis
DO $$ BEGIN
    CREATE TYPE qualified_status AS ENUM ('yes', 'no', 'maybe');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE sell_timeline_status AS ENUM ('asap', '3_to_6_months', '6_to_12_months', 'just_exploring');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE call_sentiment_status AS ENUM ('positive', 'neutral', 'negative');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Main Calls Table
CREATE TABLE IF NOT EXISTS calls (
    call_id UUID PRIMARY KEY,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    
    -- Dynamic Variables
    owner_name TEXT,
    property_address TEXT,
    lead_source TEXT,
    agent_name TEXT,
    phone_number TEXT,
    country_code TEXT,
    country_name TEXT,
    
    -- Call Data
    transcript TEXT,
    summary TEXT,
    provider_call_id TEXT,
    conversation_id TEXT,
    connected BOOLEAN,
    duration_seconds INTEGER,
    started_at TIMESTAMP WITH TIME ZONE,
    end_reason TEXT,
    recording_url TEXT,
    
    -- Post-Call Analysis
    qualified qualified_status,
    sell_timeline sell_timeline_status,
    motivation TEXT,
    objections TEXT,
    follow_up_required BOOLEAN,
    call_sentiment call_sentiment_status
);

-- Add newer dashboard fields safely when upgrading an existing calls table.
ALTER TABLE calls ADD COLUMN IF NOT EXISTS phone_number TEXT;
ALTER TABLE calls ADD COLUMN IF NOT EXISTS country_code TEXT;
ALTER TABLE calls ADD COLUMN IF NOT EXISTS country_name TEXT;
ALTER TABLE calls ADD COLUMN IF NOT EXISTS summary TEXT;
ALTER TABLE calls ADD COLUMN IF NOT EXISTS provider_call_id TEXT;
ALTER TABLE calls ADD COLUMN IF NOT EXISTS conversation_id TEXT;
ALTER TABLE calls ADD COLUMN IF NOT EXISTS connected BOOLEAN;
ALTER TABLE calls ADD COLUMN IF NOT EXISTS duration_seconds INTEGER;
ALTER TABLE calls ADD COLUMN IF NOT EXISTS started_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE calls ADD COLUMN IF NOT EXISTS end_reason TEXT;
ALTER TABLE calls ADD COLUMN IF NOT EXISTS recording_url TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS calls_provider_call_id_idx
    ON calls (provider_call_id)
    WHERE provider_call_id IS NOT NULL;

-- Row Level Security (RLS) configuration
ALTER TABLE calls ENABLE ROW LEVEL SECURITY;

-- Allow read access to everyone (or configure based on your needs)
DO $$ BEGIN
    CREATE POLICY "Enable read access for all users" ON calls
        AS PERMISSIVE FOR SELECT
        TO public
        USING (true);
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Allow insert access from the backend (service role bypasses RLS, but for anon key we'd need this)
DO $$ BEGIN
    CREATE POLICY "Enable insert access for all users" ON calls
        AS PERMISSIVE FOR INSERT
        TO public
        WITH CHECK (true);
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;
