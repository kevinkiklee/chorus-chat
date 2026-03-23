-- Enable RLS on all tables
alter table user_profiles enable row level security;
alter table groups enable row level security;
alter table group_memberships enable row level security;
alter table channels enable row level security;
alter table messages enable row level security;
alter table memories enable row level security;
alter table ai_provider_settings enable row level security;

-- user_profiles: anyone authenticated can read, users can write their own
create policy "Anyone can view profiles" on user_profiles
  for select using (auth.uid() is not null);
create policy "Users can insert own profile" on user_profiles
  for insert with check (auth.uid() = user_id);
create policy "Users can update own profile" on user_profiles
  for update using (auth.uid() = user_id);

-- groups: members can view their groups
create policy "Members can view groups" on groups
  for select using (
    exists (select 1 from group_memberships where group_id = groups.id and user_id = auth.uid())
  );
create policy "Authenticated users can create groups" on groups
  for insert with check (auth.uid() = created_by);

-- group_memberships
create policy "Members can view memberships" on group_memberships
  for select using (
    exists (select 1 from group_memberships gm where gm.group_id = group_memberships.group_id and gm.user_id = auth.uid())
  );
create policy "Users can join groups" on group_memberships
  for insert with check (auth.uid() = user_id);

-- channels
create policy "Members can view channels" on channels
  for select using (
    exists (select 1 from group_memberships where group_id = channels.group_id and user_id = auth.uid())
  );
create policy "Members can create channels" on channels
  for insert with check (
    exists (select 1 from group_memberships where group_id = channels.group_id and user_id = auth.uid())
  );

-- messages
create policy "Members can view messages" on messages
  for select using (
    exists (
      select 1 from group_memberships gm
      join channels c on c.group_id = gm.group_id
      where c.id = messages.channel_id and gm.user_id = auth.uid()
    )
  );
create policy "Members can insert messages" on messages
  for insert with check (
    exists (
      select 1 from group_memberships gm
      join channels c on c.group_id = gm.group_id
      where c.id = messages.channel_id and gm.user_id = auth.uid()
    )
  );

-- memories: service role handles all writes; users can read
create policy "Members can view memories" on memories
  for select using (
    exists (
      select 1 from group_memberships gm
      join channels c on c.group_id = gm.group_id
      where c.id = memories.channel_id and gm.user_id = auth.uid()
    )
  );

-- ai_provider_settings
create policy "Members can view AI settings" on ai_provider_settings
  for select using (
    exists (select 1 from group_memberships where group_id = ai_provider_settings.group_id and user_id = auth.uid())
  );
create policy "Owners can insert AI settings" on ai_provider_settings
  for insert with check (
    exists (select 1 from group_memberships where group_id = ai_provider_settings.group_id and user_id = auth.uid() and role = 'owner')
  );

create policy "Owners can update AI settings" on ai_provider_settings
  for update using (
    exists (select 1 from group_memberships where group_id = ai_provider_settings.group_id and user_id = auth.uid() and role = 'owner')
  ) with check (
    exists (select 1 from group_memberships where group_id = ai_provider_settings.group_id and user_id = auth.uid() and role = 'owner')
  );
