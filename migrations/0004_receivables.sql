alter table entries add column receivable text check (
  receivable is null or (
    json_valid(receivable)
    and json_type(receivable) = 'object'
    and json_type(receivable, '$.debtor') is 'text'
    and length(trim(json_extract(receivable, '$.debtor'))) between 1 and 120
    and json_type(receivable, '$.dueOn') is 'text'
    and coalesce(json_type(receivable, '$.receivedOn'), '') in ('text', 'null')
    and json_type(receivable, '$.note') is 'text'
    and kind = 'income' and recurrence_id is null
    and external_source is null and is_ignored = 0
    and occurred_on = coalesce(json_extract(receivable, '$.receivedOn'), json_extract(receivable, '$.dueOn'))
    and competencia = substr(occurred_on, 1, 7)
  )
);

create index entries_receivable_user_idx on entries(user_id) where receivable is not null;
