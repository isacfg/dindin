-- Paired devices inherit the model tools available at the time of this migration.
update agentHost
set defaultCapabilities = '["list_payables","classify_expense","create_payable","list_receivables","create_receivable","get_profile","list_months","get_month","get_household","list_recurrences","list_categories","list_cards","list_reserves","list_open_finance","list_transaction_rules","update_preferences","create_category","update_category","create_card","update_card","create_reserve","update_reserve_settings","update_connected_account","rename_connection","save_transaction_rule","delete_transaction_rule"]',
    expiresAt = null, updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
where userId is not null and status in ('active', 'pending_enrollment');

update agent
set status = 'active',
    userId = (select h.userId from agentHost h where h.id = agent.hostId),
    expiresAt = null,
    activatedAt = coalesce(activatedAt, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
where mode = 'delegated' and status in ('active', 'pending', 'expired')
  and exists (
    select 1 from agentHost h where h.id = agent.hostId and h.userId is not null
      and h.status = 'active' and h.publicKey <> ''
      and (agent.userId is null or agent.userId = h.userId)
  );

update agentCapabilityGrant
set status = 'active', constraints = null, expiresAt = null,
    grantedBy = (select a.userId from agent a where a.id = agentCapabilityGrant.agentId),
    updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
where status in ('active', 'pending') and exists (
  select 1 from agent a
  join agentHost h on h.id = a.hostId
  join json_each(h.defaultCapabilities) c
  where a.id = agentCapabilityGrant.agentId and a.mode = 'delegated' and a.status = 'active'
    and h.status = 'active' and h.userId = a.userId and h.publicKey <> ''
    and c.value = agentCapabilityGrant.capability
);

insert into agentCapabilityGrant (id, agentId, capability, grantedBy, status, createdAt, updatedAt)
select lower(hex(randomblob(16))), a.id, c.value, a.userId, 'active',
       strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
from agent a
join agentHost h on h.id = a.hostId
join json_each(h.defaultCapabilities) c
where a.mode = 'delegated' and a.status = 'active'
  and h.status = 'active' and h.userId = a.userId and h.publicKey <> ''
  and not exists (
    select 1 from agentCapabilityGrant g
    where g.agentId = a.id and g.capability = c.value and g.status = 'active'
  );

update approvalRequest
set status = 'approved', updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
where status = 'pending' and exists (
  select 1 from agent a
  join agentHost h on h.id = a.hostId
  where a.id = approvalRequest.agentId and a.mode = 'delegated' and a.status = 'active'
    and h.status = 'active' and h.userId = a.userId and h.publicKey <> ''
);
