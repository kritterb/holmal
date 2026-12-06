-- AI meal suggestions cost money per request, so each household gets a daily limit.
-- The suggest-meals Edge Function calls register_ai_request() before asking the AI.


create table private.ai_usage (
  household_id  uuid not null references public.households (id) on delete cascade,
  usage_date    date not null,
  request_count integer not null default 0,
  primary key (household_id, usage_date)
);


-- Counts a request for the household and returns false once today's limit is reached.
create function public.register_ai_request(target_household_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  daily_limit constant integer := 60;
  requests_today integer;
begin
  if not private.is_household_member(target_household_id) then
    raise exception 'Not a member of this household' using errcode = '42501';
  end if;

  insert into private.ai_usage (household_id, usage_date, request_count)
  values (target_household_id, private.today(), 1)
  on conflict (household_id, usage_date)
    do update set request_count = private.ai_usage.request_count + 1
  returning request_count into requests_today;

  return requests_today <= daily_limit;
end;
$$;

revoke execute on function public.register_ai_request(uuid) from public, anon;
grant execute on function public.register_ai_request(uuid) to authenticated;
