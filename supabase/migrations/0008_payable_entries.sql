alter table public.entries
  add column payable jsonb,
  add constraint entries_payable_valid check (
    payable is null or (
      jsonb_typeof(payable) = 'object'
      and payable ?& array['dueOn', 'purchasedOn', 'paidOn', 'note']
      and jsonb_typeof(payable->'dueOn') = 'string'
      and jsonb_typeof(payable->'purchasedOn') in ('string', 'null')
      and jsonb_typeof(payable->'paidOn') in ('string', 'null')
      and jsonb_typeof(payable->'note') = 'string'
      and kind = 'expense'
      and card_id is null
      and recurrence_id is null
      and external_source is null
      and not is_ignored
      and occurred_on = coalesce((payable->>'paidOn')::date, (payable->>'dueOn')::date)
      and competencia = to_char(occurred_on, 'YYYY-MM')
    )
  );

create index entries_user_payable_idx
  on public.entries (user_id, id)
  where payable is not null;
