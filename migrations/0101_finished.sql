-- When somebody last said how a renewal ended. It stays when the end is taken back, so only an owner can delete what was finished.
alter table policy add column finished_at text;
update policy set finished_at = updated_at where outcome is not null;
-- Ends that were taken back are in the history by client and number. The client may have another name now, so the number decides.
-- Two renewals of one policy share it. Then both are marked, because a mark too many only means asking an owner.
update policy set finished_at = (select max(a.at) from audit a where a.workspace_id = policy.workspace_id and a.action = 'renewal.unended'
  and substr(a.subject, -length(', ' || policy.number)) = ', ' || policy.number) where finished_at is null;

-- The database does it, so no way of closing a renewal can forget the mark.
create trigger policy_finished after update of outcome on policy when new.outcome is not null and new.outcome is not old.outcome
begin
  update policy set finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where id = new.id;
end;
create trigger policy_added_finished after insert on policy when new.outcome is not null
begin
  update policy set finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where id = new.id;
end;
