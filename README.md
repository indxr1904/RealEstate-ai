# EstateVoice

EstateVoice is a responsive real-estate outbound calling dashboard built with Next.js, Hoomanlabs, and Supabase. It starts AI-assisted homeowner qualification calls, stores completed conversations through a webhook, and presents transcripts, summaries, qualification signals, callback requirements, and recordings in a single operations dashboard.

## Features

- Trigger outbound property-advisor calls from the dashboard.
- Pass homeowner, property, campaign, country, and phone context to the voice agent.
- Search countries and generate validated E.164 phone numbers.
- Receive Hoomanlabs call-completion webhooks.
- Store call transcripts and post-call analysis in Supabase.
- Display total calls, connection rate, qualification rate, and required follow-ups.
- Review AI summaries, full transcripts, homeowner motivation, timeline, sentiment, objections, and recordings.
- Request an asynchronous property estimate during a call.
- Idempotently update existing calls using provider identifiers.
- Responsive dark glassmorphism interface for mobile, tablet, and desktop.
- Truncate long addresses in cards while exposing the full address through the native hover tooltip.

## Technology Stack

| Layer            | Technology                                  |
| ---------------- | ------------------------------------------- |
| Application      | Next.js 16 App Router, React 19, TypeScript |
| Styling          | CSS Modules and global CSS                  |
| Database         | Supabase Postgres                           |
| Voice automation | Hoomanlabs outbound campaigns and webhooks  |
| Phone validation | `libphonenumber-js`                         |
| Deployment       | Vercel or any Node.js-compatible platform   |

## Architecture

```mermaid
flowchart LR
    U[Dashboard user] -->|Submit lead| T[POST /api/calls/trigger]
    T -->|Create outbound task| H[Hoomanlabs]
    H -->|Place voice call| P[Homeowner]
    H -->|Optional estimate request| E[POST /api/tools/property-estimate]
    H -->|Call-end webhook| W[POST /api/webhooks/hoomanlabs]
    W -->|Upsert call and analysis| S[(Supabase)]
    S -->|Load recent calls| D[EstateVoice dashboard]
```

## Call Lifecycle

1. An operator enters the homeowner name, property address, country, phone number, and lead source.
2. The application validates and converts the phone number to E.164 format.
3. `/api/calls/trigger` creates a task in the configured Hoomanlabs campaign.
4. Hoomanlabs calls the homeowner and uses the supplied context as agent variables.
5. The agent can call the property-estimate tool if the homeowner requests an initial valuation.
6. Hoomanlabs posts the completed transcript and analysis to the webhook endpoint.
7. The webhook normalizes the payload and upserts it into Supabase.
8. The dashboard reloads the saved conversation and performance metrics.

## Project Structure

```text
RealEstate-ai/
├── public/                              # Static application assets
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── calls/trigger/route.ts   # Starts a Hoomanlabs outbound call
│   │   │   ├── tools/property-estimate/ # Property-estimate tool endpoint
│   │   │   └── webhooks/hoomanlabs/     # Saves completed calls to Supabase
│   │   ├── globals.css                  # Global theme and viewport rules
│   │   ├── layout.tsx                   # Root layout and metadata
│   │   ├── page.module.css              # Responsive dashboard styling
│   │   └── page.tsx                     # Dashboard and recent-call view
│   ├── components/
│   │   ├── TriggerCallForm.module.css
│   │   └── TriggerCallForm.tsx           # Lead form and E.164 validation
│   └── utils/
│       └── supabase.ts                   # Supabase client configuration
├── .env.example                         # Environment variable template
├── supabase_schema.sql                  # Idempotent database setup/migration
├── next.config.ts
├── package.json
└── README.md
```

## Prerequisites

- Node.js 20 or newer
- npm
- A Supabase project
- A Hoomanlabs account, agent, and outbound campaign
- A public HTTPS URL for receiving webhooks during local development, such as an ngrok URL
- A connected outbound phone number configured in the voice provider/Hoomanlabs account

## Local Setup

### 1. Clone the repository

```bash
git clone https://github.com/indxr1904/RealEstate-ai.git
cd RealEstate-ai
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy `.env.example` to `.env.local` and provide your own credentials.

```bash
cp .env.example .env.local
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
```

| Variable                        | Required    | Purpose                                   |
| ------------------------------- | ----------- | ----------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | Yes         | Supabase project URL                      |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes         | Supabase public/anonymous key             |
| `SUPABASE_SERVICE_ROLE_KEY`     | Recommended | Server-side webhook database writes       |
| `HOOMANLABS_API_KEY`            | Yes         | Hoomanlabs API authentication             |
| `HOOMANLABS_CAMPAIGN_ID`        | Yes         | Outbound campaign identifier              |
| `HOOMANLABS_AGENT_ID`           | Yes         | Voice agent identifier                    |
| `HOOMANLABS_WEBHOOK_SECRET`     | No          | Reserved for webhook-signature validation |

Never commit `.env.local` or production credentials. Environment files are ignored by Git.

### 4. Create the Supabase schema

Open the Supabase SQL Editor and run [`supabase_schema.sql`](./supabase_schema.sql).

The script is safe to run more than once: enum creation catches duplicate objects, tables use `IF NOT EXISTS`, and newer columns are added with additive migrations.

The schema stores:

- Homeowner and property context
- Provider call and conversation identifiers
- Transcript and summary
- Connection status, duration, end reason, and recording URL
- Qualification status and selling timeline
- Motivation, objections, follow-up requirement, and sentiment

> The included policies allow public reads and inserts for demonstration purposes. Tighten Row Level Security before using the application with production or sensitive customer data.

### 5. Start the application

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Hoomanlabs Configuration

### Outbound campaign

Set the agent and campaign IDs in `.env.local`. The trigger route submits the following dynamic context:

- `owner_name`
- `property_address`
- `lead_source`
- `agent_name`
- `phone_number`
- `country_code`
- `country_name`

### Call-end webhook

Configure Hoomanlabs to send call events to:

```text
POST https://YOUR-PUBLIC-DOMAIN/api/webhooks/hoomanlabs
```

The webhook accepts call identifiers, transcript entries, call metadata, dynamic variables, and analysis results. It uses a deterministic UUID and upsert behavior to avoid duplicate call records.

### Property-estimate tool

Configure the agent tool as:

```text
Name: get_property_estimate
Method: POST
URL: https://YOUR-PUBLIC-DOMAIN/api/tools/property-estimate
Content-Type: application/json
```

Request body:

```json
{
  "property_address": "${property_address}",
  "call_id": "${callSid}"
}
```

Expected response fields:

```text
estimated_value_range
comparable_recent_sales
average_days_on_market
message_to_agent
```

The current endpoint returns mock estimate data for demonstration. Replace it with a real property-data provider before production use.

For asynchronous tool execution:

- Enable Async mode.
- Enable Return response.
- Disable multiple invocations.
- Use one configured initial message only to avoid duplicate speech.
- Map each response variable to the matching top-level response field.

## API Routes

| Method | Route                          | Description                                                |
| ------ | ------------------------------ | ---------------------------------------------------------- |
| `POST` | `/api/calls/trigger`           | Validates the lead and creates a Hoomanlabs outbound task  |
| `POST` | `/api/webhooks/hoomanlabs`     | Receives call completion data and upserts it into Supabase |
| `POST` | `/api/tools/property-estimate` | Returns an initial property estimate to the voice agent    |

## Available Scripts

```bash
npm run dev      # Start the development server
npm run build    # Create an optimized production build
npm run start    # Start the production server
npm run lint     # Run ESLint
```

## Production Deployment

1. Deploy the repository to Vercel or another Node.js platform.
2. Add every required environment variable in the hosting dashboard.
3. Run the Supabase schema and review the production RLS policies.
4. Replace the local/ngrok URLs in Hoomanlabs with the permanent HTTPS domain.
5. Confirm that the campaign uses the correct agent version and outbound number.
6. Test the trigger route, property tool, call-end webhook, and Supabase insert flow.

## Security Notes

- Keep the Supabase service-role key server-side only.
- Never expose Hoomanlabs credentials in client components.
- Restrict Supabase RLS policies before production deployment.
- Webhook signature verification is currently a placeholder pending the exact Hoomanlabs signature specification.
- Validate consent, do-not-call requirements, recording disclosure, and telemarketing laws for every supported country.
- The application should not be treated as a legal, tax, financial, lending, or appraisal service.

## Troubleshooting

### `Invalid agent or version`

Confirm that `HOOMANLABS_AGENT_ID` references the published/live agent version used by the campaign.

### `Invalid from number`

Use an active outbound number connected to Hoomanlabs/Twilio. The homeowner's number belongs in the dashboard destination-number field.

### Phone number must use E.164 format

Select the correct country and enter the national phone number. The form generates a value such as `+14155552671`.

### Supabase type already exists

Use the current `supabase_schema.sql`. Its enum blocks catch `duplicate_object`, so the setup can be rerun safely.

### Calls are not appearing

- Confirm the webhook uses the current public HTTPS URL.
- Check that Hoomanlabs sends a call identifier.
- Verify the Supabase URL and keys.
- Confirm the latest additive schema migration has been applied.
- Review the application logs for webhook or Supabase errors.

## Current Limitations

- Property estimates are mocked and are not formal appraisals.
- Webhook signature verification must be implemented against the provider's official signing format.
- Callback preferences are captured conversationally but are not yet written to a calendar.
- Authentication and role-based dashboard access are not yet included.

## Contributing

1. Create a feature branch.
2. Make and test your changes.
3. Run `npm run lint` and `npm run build`.
4. Open a pull request with a clear description of the change.

## License

No license has been specified. All rights are reserved by the repository owner unless a license is added.
