-- How this agency works: its state, when a rise matters, and how much it can re-shop.
create table setup (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  state text not null default 'OK',
  rise real not null default 10,
  gap real not null default 5,
  ahead integer not null default 90,
  per_week integer not null default 10,
  phone text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create unique index setup_one on setup (workspace_id);

-- One list of rate changes that somebody added. "lines" says what it covers, as JSON.
create table report (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  state text not null,
  kind text not null check (kind in ('serff', 'mississippi', 'table', 'typed')),
  name text not null,
  from_day text,
  to_day text,
  lines text not null default '[]',
  file_id text,
  skipped integer not null default 0,
  odd text not null default '[]',
  by_name text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- One filed change for one company and line. "fixed" is set when a person corrected it, "off" when it isn't about the agency's business.
create table filing (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  report_id text not null references report(id) on delete cascade,
  state text not null,
  company text not null,
  also text not null default '[]',
  number text not null,
  line text not null,
  fresh text,
  renew text,
  pct real,
  note text not null default '',
  look text not null default '',
  fixed integer not null default 0,
  off integer not null default 0,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create unique index filing_one on filing (workspace_id, state, number, company, line);
create index filing_report on filing (workspace_id, report_id);

-- A carrier as the agency writes it. "legal" holds the names in the state's lists that a person said are this carrier.
create table carrier (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null,
  key text not null,
  legal text not null default '[]',
  seen text not null default '[]',
  checked_by text,
  extra text not null default '[]',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create unique index carrier_one on carrier (workspace_id, key);

-- One renewal of one policy, what was decided about it and how it ended.
create table policy (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  carrier_id text not null references carrier(id),
  client text not null,
  number text not null,
  line text not null,
  state text not null,
  renews text not null,
  premium real not null,
  term integer not null default 12,
  contact text not null default '',
  handler text not null default '',
  skip text not null default '[]',
  choice text check (choice in ('shop', 'call', 'leave')),
  worker_id text,
  outcome text check (outcome in ('kept', 'moved', 'left')),
  final_premium real,
  moved_to text not null default '',
  by_list integer not null default 0,
  note text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create unique index policy_one on policy (workspace_id, number, renews);
create index policy_renews on policy (workspace_id, renews);

-- Who gets a message when a new list changes the work.
create table teller (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  user_id text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create unique index teller_one on teller (workspace_id, user_id);
