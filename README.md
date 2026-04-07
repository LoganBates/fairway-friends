# Fairway Friends

Private tee-time coordination for a recurring golf group. Members can post tee times, claim up to four named seats on a first-come basis, join a waitlist when a card is full, and automatically receive notifications when a new round opens or a waitlisted seat clears.

## Stack

- Next.js 16 App Router
- TypeScript
- Tailwind CSS 4
- Supabase for auth, Postgres, and RLS
- Resend for email notifications
- Twilio for SMS notifications

## MVP Features

- Invite-only member access
- Member-created tee times with automatic self-booking for the creator
- Seat-based reservations with support for named guests
- Seat-by-seat waitlist with automatic promotion when a spot opens
- Dashboard and calendar views
- Profile settings for SMS opt-in
- Admin invite screen
- JSON API routes for tee times, seats, and profile updates
- Demo mode fallback when Supabase env vars are not configured

## Local Setup

1. Install dependencies:

```bash
npm install
```

2. Copy the env template:

```bash
cp .env.example .env.local
```

3. Create a Supabase project and apply the SQL migration in [supabase/migrations/20260406143000_fairway_friends.sql](/Users/logan/sandbox/golf/friends-app/supabase/migrations/20260406143000_fairway_friends.sql).

4. Fill in the Supabase, Resend, and Twilio env vars in `.env.local`.

5. Run the app:

```bash
npm run dev
```

## Environment Variables

Required for live mode:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `NEXT_PUBLIC_SITE_URL`

Optional but recommended:

- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`
- `TWILIO_ACCOUNT_SID`
- `TWILIO_AUTH_TOKEN`
- `TWILIO_PHONE_NUMBER`

If the Supabase public env vars are omitted, the app boots in seeded demo mode with sample members and tee times.

## Key App Routes

- `/login`
- `/dashboard`
- `/calendar`
- `/tee-times/new`
- `/tee-times/[id]`
- `/profile`
- `/admin/invites`

## API Routes

- `GET /api/tee-times`
- `POST /api/tee-times`
- `GET /api/tee-times/:id`
- `POST /api/tee-times/:id/join`
- `POST /api/tee-times/:id/waitlist`
- `POST /api/tee-times/:id/cancel`
- `PATCH /api/seats/:seatId`
- `PATCH /api/profile`

## Verification

- `npm run lint`
- `npm run build`

The build script uses webpack explicitly because it is more stable in restricted environments than the default Turbopack build path.

