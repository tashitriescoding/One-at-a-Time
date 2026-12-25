create table public.lists(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (length(name) between 1 and 60),
  created_at timestamptz not null default now(),
  unique (id,user_id)
);
create table public.tasks(
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  list_id uuid not null,
  title text not null check (length(title)<=140),
  notes text not null default '',
  due text not null default '',
  urgency int not null check (urgency between 0 and 2),
  created bigint not null,
  completed_at timestamptz,
  primary key (user_id,id),
  foreign key (list_id,user_id) references public.lists(id,user_id) on delete cascade
);
alter table public.lists enable row level security;
alter table public.tasks enable row level security;
create policy own_lists on public.lists for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy own_tasks on public.tasks for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
grant select,insert,update,delete on public.lists,public.tasks to authenticated;

create function public.delete_me() returns void language sql security definer set search_path='' as
$$ delete from auth.users where id=auth.uid() $$;
revoke execute on function public.delete_me() from public,anon;
grant execute on function public.delete_me() to authenticated;
