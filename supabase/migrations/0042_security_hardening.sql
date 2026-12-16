-- Security hardening.

-- ------------------------------------------------------------------ foods
--
-- Health Canada and Open Food Facts rows are readable by everyone (0029), so a
-- user who could write one could plant numbers in every other user's log. The
-- server writes them with the service role from data it fetched itself.
drop policy if exists foods_insert on public.foods;
create policy foods_insert on public.foods for insert to authenticated
  with check (auth.uid() = created_by and source not in ('cnf', 'off'));

drop policy if exists foods_update on public.foods;
create policy foods_update on public.foods for update to authenticated
  using (auth.uid() = created_by and source not in ('cnf', 'off'))
  with check (auth.uid() = created_by and source not in ('cnf', 'off'));

drop policy if exists foods_delete on public.foods;
create policy foods_delete on public.foods for delete to authenticated
  using (auth.uid() = created_by and source not in ('cnf', 'off'));

-- -------------------------------------------------------------- exercises
--
-- A custom exercise is its creator's, like a custom food (0028). Exercises
-- already in your own workouts stay readable so past sessions keep their names.
drop policy if exists exercises_read on public.exercises;
create policy exercises_read on public.exercises for select to authenticated
  using (
    created_by is null
    or created_by = auth.uid()
    or exists (
      select 1
        from public.workout_exercises we
        join public.workouts w on w.id = we.workout_id
       where we.exercise_id = exercises.id and w.user_id = auth.uid()
    )
  );

-- -------------------------------------------------------------- error_log
--
-- Inserts stay open to signed-out pages, but only for the text columns, so
-- nobody can attribute a row to another user. The trigger caps the rate so an
-- open insert cannot fill the database.
revoke all on public.error_log from anon, authenticated;
grant insert (source, message, detail, path) on public.error_log to anon, authenticated;

create index if not exists error_log_at_idx on public.error_log (at);

create or replace function public.error_log_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.error_log where at > now() - interval '1 hour') >= 500 then
    raise exception 'error_log rate limit';
  end if;
  return new;
end;
$$;

revoke all on function public.error_log_rate_limit() from public, anon, authenticated;

drop trigger if exists error_log_rate_limit on public.error_log;
create trigger error_log_rate_limit before insert on public.error_log
  for each row execute function public.error_log_rate_limit();

-- -------------------------------------------------------- delete_my_account
--
-- Rows someone else still uses are left behind, ownerless through the FK:
-- another user's recipe or workout holds them, and that reference would block
-- the whole delete. Shared rows stay for the same reason, plus everyone's log.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not signed in';
  end if;

  delete from public.recipes where user_id = uid;
  delete from public.workouts where user_id = uid;
  delete from public.intake_entries where user_id = uid;
  delete from public.foods f
   where f.created_by = uid
     and f.source not in ('cnf', 'off')
     and not exists (select 1 from public.recipe_ingredients ri where ri.food_id = f.id);
  delete from public.exercises e
   where e.created_by = uid
     and not exists (select 1 from public.workout_exercises we where we.exercise_id = e.id);
  delete from auth.users where id = uid;
end;
$$;

-- ------------------------------------------------------------- functions
alter function public.exercise_bests(text[], date, uuid) set search_path = public;
alter function public.last_session_slots(text[], date, uuid) set search_path = public;
alter function public.add_workout_exercise(uuid, text) set search_path = public;

-- A trigger function; nothing should call it over the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
