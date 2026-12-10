# Cloudflare D1 para autenticação e finanças

O Worker usa um único banco D1 para as tabelas do Better Auth, os dados financeiros e o cache de autenticação. O DinDin ainda não tem contas nem histórico de produção, então a primeira publicação pode começar com as migrações do D1 e um banco vazio.

A alternativa era manter o PostgreSQL externo e conectá-lo pelo Hyperdrive. Essa opção preservaria as políticas de acesso do PostgreSQL. O D1 elimina a instância externa e permite usar o mesmo binding no Worker e nos testes locais.

O banco fica acessível pelo binding do Worker. As consultas usam a conta autenticada para conferir o acesso por titular ou espaço do casal. Webhooks assinados e tarefas agendadas usam o acesso interno. As operações que reatribuem vínculos e excluem registros relacionados executam em um lote atômico do D1. O cache de autenticação usa uma restrição única e uma escrita condicional para impedir a reutilização concorrente de um token de agente.

Esta decisão atualiza as decisões de armazenamento e autenticação nas ADRs [0001](0001-api-hono-cloudflare-workers-e-supabase-rls.md) e [0003](0003-modo-privado-casal-e-integracao-meu-pluggy.md).
