create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create table if not exists public.members (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  display_name text not null,
  phone text,
  sms_opt_in boolean not null default false,
  role text not null default 'member' check (role in ('admin', 'member')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.tee_times (
  id uuid primary key default gen_random_uuid(),
  course_name text not null,
  start_at timestamptz not null,
  created_by uuid not null references public.members (id) on delete cascade,
  notes text,
  capacity integer not null default 4 check (capacity = 4),
  status text not null default 'scheduled' check (status in ('scheduled', 'completed', 'canceled')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  tee_time_id uuid not null references public.tee_times (id) on delete cascade,
  booked_by uuid not null references public.members (id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'canceled')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.reservation_seats (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations (id) on delete cascade,
  tee_time_id uuid not null references public.tee_times (id) on delete cascade,
  seat_type text not null check (seat_type in ('self', 'guest')),
  guest_name text,
  status text not null check (status in ('booked', 'waitlisted', 'canceled')),
  waitlist_position integer,
  promoted_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint waitlist_position_required
    check (
      (status = 'waitlisted' and waitlist_position is not null)
      or (status <> 'waitlisted')
    )
);

create table if not exists public.notification_events (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  tee_time_id uuid references public.tee_times (id) on delete cascade,
  type text not null check (
    type in (
      'tee_time_created',
      'booking_confirmed',
      'booking_canceled',
      'waitlist_joined',
      'waitlist_promoted',
      'invite_sent'
    )
  ),
  channel text not null check (channel in ('email', 'sms')),
  sent_at timestamptz not null default timezone('utc', now()),
  delivery_status text not null check (delivery_status in ('pending', 'sent', 'skipped', 'failed')),
  message text not null
);

create table if not exists public.pending_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  display_name text not null,
  role text not null default 'member' check (role in ('admin', 'member')),
  invited_by uuid not null references public.members (id) on delete cascade,
  status text not null default 'sent' check (status in ('sent', 'accepted')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists tee_times_start_at_idx on public.tee_times (start_at);
create index if not exists reservations_tee_time_id_idx on public.reservations (tee_time_id);
create index if not exists reservations_booked_by_idx on public.reservations (booked_by);
create index if not exists reservation_seats_tee_time_status_idx on public.reservation_seats (tee_time_id, status);
create index if not exists reservation_seats_waitlist_idx on public.reservation_seats (tee_time_id, waitlist_position)
  where status = 'waitlisted';
create index if not exists notification_events_member_id_idx on public.notification_events (member_id, sent_at desc);
create unique index if not exists pending_invites_email_status_idx on public.pending_invites (email, status)
  where status = 'sent';

drop trigger if exists members_set_updated_at on public.members;
create trigger members_set_updated_at
before update on public.members
for each row execute function public.set_updated_at();

drop trigger if exists tee_times_set_updated_at on public.tee_times;
create trigger tee_times_set_updated_at
before update on public.tee_times
for each row execute function public.set_updated_at();

drop trigger if exists reservations_set_updated_at on public.reservations;
create trigger reservations_set_updated_at
before update on public.reservations
for each row execute function public.set_updated_at();

drop trigger if exists reservation_seats_set_updated_at on public.reservation_seats;
create trigger reservation_seats_set_updated_at
before update on public.reservation_seats
for each row execute function public.set_updated_at();

drop trigger if exists pending_invites_set_updated_at on public.pending_invites;
create trigger pending_invites_set_updated_at
before update on public.pending_invites
for each row execute function public.set_updated_at();

create or replace function public.is_admin(p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.members
    where id = p_user_id and role = 'admin'
  );
$$;

create or replace function public.sync_member_from_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  metadata_display_name text;
  metadata_role text;
begin
  metadata_display_name := coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1));
  metadata_role := coalesce(new.raw_user_meta_data ->> 'role', 'member');

  insert into public.members (
    id,
    email,
    display_name,
    phone,
    sms_opt_in,
    role
  )
  values (
    new.id,
    new.email,
    metadata_display_name,
    null,
    false,
    case when metadata_role = 'admin' then 'admin' else 'member' end
  )
  on conflict (id) do update
  set
    email = excluded.email,
    display_name = coalesce(public.members.display_name, excluded.display_name),
    role = public.members.role;

  update public.pending_invites
  set status = 'accepted'
  where email = new.email and status = 'sent';

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.sync_member_from_auth_user();

create or replace function public.active_member_seat_count(
  p_tee_time_id uuid,
  p_member_id uuid
)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)
  from public.reservation_seats seats
  join public.reservations reservations
    on reservations.id = seats.reservation_id
  where seats.tee_time_id = p_tee_time_id
    and reservations.booked_by = p_member_id
    and seats.status in ('booked', 'waitlisted');
$$;

create or replace function public.member_has_self_seat(
  p_tee_time_id uuid,
  p_member_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.reservation_seats seats
    join public.reservations reservations
      on reservations.id = seats.reservation_id
    where seats.tee_time_id = p_tee_time_id
      and reservations.booked_by = p_member_id
      and seats.seat_type = 'self'
      and seats.status in ('booked', 'waitlisted')
  );
$$;

create or replace function public.rebalance_waitlist_positions(p_tee_time_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  with normalized as (
    select
      seats.id,
      row_number() over (order by seats.waitlist_position asc, seats.created_at asc, seats.id asc) as position
    from public.reservation_seats seats
    where seats.tee_time_id = p_tee_time_id
      and seats.status = 'waitlisted'
  )
  update public.reservation_seats seats
  set waitlist_position = normalized.position
  from normalized
  where seats.id = normalized.id;
end;
$$;

create or replace function public.create_tee_time_booking(
  p_course_name text,
  p_start_at timestamptz,
  p_notes text,
  p_created_by uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tee_time_id uuid;
  v_reservation_id uuid;
begin
  if auth.uid() is distinct from p_created_by then
    raise exception 'You can only create tee times for yourself.';
  end if;

  insert into public.tee_times (
    course_name,
    start_at,
    created_by,
    notes,
    capacity,
    status
  )
  values (
    p_course_name,
    p_start_at,
    p_created_by,
    nullif(trim(p_notes), ''),
    4,
    'scheduled'
  )
  returning id into v_tee_time_id;

  insert into public.reservations (tee_time_id, booked_by, status)
  values (v_tee_time_id, p_created_by, 'active')
  returning id into v_reservation_id;

  insert into public.reservation_seats (
    reservation_id,
    tee_time_id,
    seat_type,
    guest_name,
    status,
    waitlist_position
  )
  values (
    v_reservation_id,
    v_tee_time_id,
    'self',
    null,
    'booked',
    null
  );

  return v_tee_time_id;
end;
$$;

create or replace function public.join_tee_time_seats(
  p_tee_time_id uuid,
  p_booked_by uuid,
  p_guest_names text[],
  p_seat_count integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_capacity integer;
  v_booked_count integer;
  v_current_count integer;
  v_has_self boolean;
  v_reservation_id uuid;
  v_booked_seat_ids uuid[] := '{}';
  v_guest_index integer := 1;
  v_new_seat_id uuid;
  v_seat_type text;
begin
  if auth.uid() is distinct from p_booked_by then
    raise exception 'You can only book seats for yourself.';
  end if;

  if p_seat_count < 1 or p_seat_count > 4 then
    raise exception 'Seat count must be between 1 and 4.';
  end if;

  perform 1
  from public.tee_times
  where id = p_tee_time_id
  for update;

  select capacity into v_capacity
  from public.tee_times
  where id = p_tee_time_id;

  if v_capacity is null then
    raise exception 'Tee time not found.';
  end if;

  select count(*) into v_booked_count
  from public.reservation_seats
  where tee_time_id = p_tee_time_id
    and status = 'booked';

  if v_capacity - v_booked_count < p_seat_count then
    raise exception 'Not enough open seats are available.';
  end if;

  select public.active_member_seat_count(p_tee_time_id, p_booked_by) into v_current_count;

  if v_current_count + p_seat_count > 4 then
    raise exception 'Members can only hold up to four seats per tee time.';
  end if;

  select public.member_has_self_seat(p_tee_time_id, p_booked_by) into v_has_self;

  insert into public.reservations (tee_time_id, booked_by, status)
  values (p_tee_time_id, p_booked_by, 'active')
  returning id into v_reservation_id;

  for i in 1..p_seat_count loop
    if not v_has_self and i = 1 then
      v_seat_type := 'self';
    else
      v_seat_type := 'guest';
    end if;

    insert into public.reservation_seats (
      reservation_id,
      tee_time_id,
      seat_type,
      guest_name,
      status,
      waitlist_position
    )
    values (
      v_reservation_id,
      p_tee_time_id,
      v_seat_type,
      case when v_seat_type = 'guest' then nullif(trim(coalesce(p_guest_names[v_guest_index], '')), '') else null end,
      'booked',
      null
    )
    returning id into v_new_seat_id;

    v_booked_seat_ids := array_append(v_booked_seat_ids, v_new_seat_id);

    if v_seat_type = 'guest' then
      v_guest_index := v_guest_index + 1;
    end if;
  end loop;

  return jsonb_build_object('booked_seat_ids', v_booked_seat_ids);
end;
$$;

create or replace function public.join_waitlist_seats(
  p_tee_time_id uuid,
  p_booked_by uuid,
  p_guest_names text[],
  p_seat_count integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_current_count integer;
  v_has_self boolean;
  v_next_position integer;
  v_reservation_id uuid;
  v_waitlisted_seat_ids uuid[] := '{}';
  v_guest_index integer := 1;
  v_new_seat_id uuid;
  v_seat_type text;
begin
  if auth.uid() is distinct from p_booked_by then
    raise exception 'You can only waitlist seats for yourself.';
  end if;

  if p_seat_count < 1 or p_seat_count > 4 then
    raise exception 'Seat count must be between 1 and 4.';
  end if;

  perform 1
  from public.tee_times
  where id = p_tee_time_id
  for update;

  if not found then
    raise exception 'Tee time not found.';
  end if;

  select public.active_member_seat_count(p_tee_time_id, p_booked_by) into v_current_count;

  if v_current_count + p_seat_count > 4 then
    raise exception 'Members can only hold up to four seats per tee time.';
  end if;

  select public.member_has_self_seat(p_tee_time_id, p_booked_by) into v_has_self;
  select coalesce(max(waitlist_position), 0) into v_next_position
  from public.reservation_seats
  where tee_time_id = p_tee_time_id
    and status = 'waitlisted';

  insert into public.reservations (tee_time_id, booked_by, status)
  values (p_tee_time_id, p_booked_by, 'active')
  returning id into v_reservation_id;

  for i in 1..p_seat_count loop
    if not v_has_self and i = 1 then
      v_seat_type := 'self';
    else
      v_seat_type := 'guest';
    end if;

    v_next_position := v_next_position + 1;

    insert into public.reservation_seats (
      reservation_id,
      tee_time_id,
      seat_type,
      guest_name,
      status,
      waitlist_position
    )
    values (
      v_reservation_id,
      p_tee_time_id,
      v_seat_type,
      case when v_seat_type = 'guest' then nullif(trim(coalesce(p_guest_names[v_guest_index], '')), '') else null end,
      'waitlisted',
      v_next_position
    )
    returning id into v_new_seat_id;

    v_waitlisted_seat_ids := array_append(v_waitlisted_seat_ids, v_new_seat_id);

    if v_seat_type = 'guest' then
      v_guest_index := v_guest_index + 1;
    end if;
  end loop;

  perform public.rebalance_waitlist_positions(p_tee_time_id);

  return jsonb_build_object('waitlisted_seat_ids', v_waitlisted_seat_ids);
end;
$$;

create or replace function public.update_guest_name(
  p_seat_id uuid,
  p_booked_by uuid,
  p_guest_name text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is distinct from p_booked_by then
    raise exception 'You can only edit your own guest seats.';
  end if;

  update public.reservation_seats seats
  set guest_name = nullif(trim(p_guest_name), '')
  from public.reservations reservations
  where seats.id = p_seat_id
    and seats.reservation_id = reservations.id
    and reservations.booked_by = p_booked_by
    and seats.seat_type = 'guest';

  if not found then
    raise exception 'Guest seat not found.';
  end if;
end;
$$;

create or replace function public.cancel_reservation_seats(
  p_tee_time_id uuid,
  p_booked_by uuid,
  p_seat_ids uuid[]
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_booked_release_count integer;
  v_promoted_seat_ids uuid[] := '{}';
  v_canceled_seat_ids uuid[] := '{}';
begin
  if auth.uid() is distinct from p_booked_by then
    raise exception 'You can only cancel your own seats.';
  end if;

  perform 1
  from public.tee_times
  where id = p_tee_time_id
  for update;

  if not found then
    raise exception 'Tee time not found.';
  end if;

  select count(*) into v_booked_release_count
  from public.reservation_seats seats
  join public.reservations reservations
    on reservations.id = seats.reservation_id
  where seats.id = any(p_seat_ids)
    and seats.tee_time_id = p_tee_time_id
    and reservations.booked_by = p_booked_by
    and seats.status = 'booked';

  with target as (
    select seats.id
    from public.reservation_seats seats
    join public.reservations reservations
      on reservations.id = seats.reservation_id
    where seats.id = any(p_seat_ids)
      and seats.tee_time_id = p_tee_time_id
      and reservations.booked_by = p_booked_by
      and seats.status in ('booked', 'waitlisted')
  ), canceled as (
    update public.reservation_seats seats
    set
      status = 'canceled',
      waitlist_position = null
    where seats.id in (select id from target)
    returning seats.id
  )
  select coalesce(array_agg(id), '{}') into v_canceled_seat_ids
  from canceled;

  update public.reservations reservations
  set status = 'canceled'
  where reservations.tee_time_id = p_tee_time_id
    and reservations.booked_by = p_booked_by
    and not exists (
      select 1
      from public.reservation_seats seats
      where seats.reservation_id = reservations.id
        and seats.status in ('booked', 'waitlisted')
    );

  if v_booked_release_count > 0 then
    with promotable as (
      select id
      from public.reservation_seats
      where tee_time_id = p_tee_time_id
        and status = 'waitlisted'
      order by waitlist_position asc, created_at asc, id asc
      limit v_booked_release_count
      for update
    ), promoted as (
      update public.reservation_seats seats
      set
        status = 'booked',
        waitlist_position = null,
        promoted_at = timezone('utc', now())
      where seats.id in (select id from promotable)
      returning seats.id
    )
    select coalesce(array_agg(id), '{}') into v_promoted_seat_ids
    from promoted;
  end if;

  perform public.rebalance_waitlist_positions(p_tee_time_id);

  return jsonb_build_object(
    'canceled_seat_ids', v_canceled_seat_ids,
    'promoted_seat_ids', v_promoted_seat_ids
  );
end;
$$;

alter table public.members enable row level security;
alter table public.tee_times enable row level security;
alter table public.reservations enable row level security;
alter table public.reservation_seats enable row level security;
alter table public.notification_events enable row level security;
alter table public.pending_invites enable row level security;

drop policy if exists "members_select_authenticated" on public.members;
create policy "members_select_authenticated"
on public.members
for select
to authenticated
using (true);

drop policy if exists "members_update_self" on public.members;
create policy "members_update_self"
on public.members
for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists "tee_times_select_authenticated" on public.tee_times;
create policy "tee_times_select_authenticated"
on public.tee_times
for select
to authenticated
using (true);

drop policy if exists "tee_times_insert_authenticated" on public.tee_times;
create policy "tee_times_insert_authenticated"
on public.tee_times
for insert
to authenticated
with check (created_by = auth.uid());

drop policy if exists "tee_times_update_creator_or_admin" on public.tee_times;
create policy "tee_times_update_creator_or_admin"
on public.tee_times
for update
to authenticated
using (created_by = auth.uid() or public.is_admin())
with check (created_by = auth.uid() or public.is_admin());

drop policy if exists "reservations_select_authenticated" on public.reservations;
create policy "reservations_select_authenticated"
on public.reservations
for select
to authenticated
using (true);

drop policy if exists "reservation_seats_select_authenticated" on public.reservation_seats;
create policy "reservation_seats_select_authenticated"
on public.reservation_seats
for select
to authenticated
using (true);

drop policy if exists "notification_events_select_self_or_admin" on public.notification_events;
create policy "notification_events_select_self_or_admin"
on public.notification_events
for select
to authenticated
using (member_id = auth.uid() or public.is_admin());

drop policy if exists "pending_invites_admin_only" on public.pending_invites;
create policy "pending_invites_admin_only"
on public.pending_invites
for select
to authenticated
using (public.is_admin());

drop policy if exists "pending_invites_insert_admin_only" on public.pending_invites;
create policy "pending_invites_insert_admin_only"
on public.pending_invites
for insert
to authenticated
with check (public.is_admin());

grant usage on schema public to authenticated;
grant select, insert, update on public.members to authenticated;
grant select, insert, update on public.tee_times to authenticated;
grant select on public.reservations to authenticated;
grant select on public.reservation_seats to authenticated;
grant select, insert on public.notification_events to authenticated;
grant select, insert on public.pending_invites to authenticated;
grant execute on function public.is_admin(uuid) to authenticated;
grant execute on function public.active_member_seat_count(uuid, uuid) to authenticated;
grant execute on function public.member_has_self_seat(uuid, uuid) to authenticated;
grant execute on function public.rebalance_waitlist_positions(uuid) to authenticated;
grant execute on function public.create_tee_time_booking(text, timestamptz, text, uuid) to authenticated;
grant execute on function public.join_tee_time_seats(uuid, uuid, text[], integer) to authenticated;
grant execute on function public.join_waitlist_seats(uuid, uuid, text[], integer) to authenticated;
grant execute on function public.update_guest_name(uuid, uuid, text) to authenticated;
grant execute on function public.cancel_reservation_seats(uuid, uuid, uuid[]) to authenticated;
