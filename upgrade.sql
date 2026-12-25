-- Run once in the Supabase SQL editor, after schema.sql.
create table public.files(
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  meta jsonb not null,
  primary key (user_id,id)
);
alter table public.files enable row level security;
create policy own_files on public.files for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
grant select,insert,update,delete on public.files to authenticated;
insert into storage.buckets(id,name,public,file_size_limit) values ('files','files',false,10485760);
create policy own_objects on storage.objects for all to authenticated
  using (bucket_id='files' and (storage.foldername(name))[1]=auth.uid()::text)
  with check (bucket_id='files' and (storage.foldername(name))[1]=auth.uid()::text);
