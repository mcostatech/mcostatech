-- Adiciona uma segunda barreira às tabelas que já têm grants diretos revogados.
-- As funções existentes mantêm o acesso do proprietário, sem políticas para visitantes.
alter table private.approval_credentials enable row level security;
alter table private.rate_limits enable row level security;
alter table private.tracking_attempts enable row level security;
alter table private.tracking_credentials enable row level security;
alter table private.tracking_gateway enable row level security;
alter table private.tracking_sessions enable row level security;
