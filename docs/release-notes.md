# Notas de versão

Estas notas são lidas pela página de administração **Plataforma → Notas de versão** (`/admin/notas-de-versao`). Descrevem o produto; não levam nomes nem emails de pessoas.

## Formato

Cada versão é uma secção `## <versão> · <data> · <planeada|lançada>`. A seguir pode vir uma linha de resumo e, depois, as categorias `### Novo`, `### Melhorado` e `### Corrigido`, com itens `- `. Um item pode terminar com `(alteração: <nome>)`, o nome da alteração OpenSpec que o entrega. A data de uma versão planeada pode ser só o mês (`2026-12`). Só estes títulos e itens são lidos; qualquer outra marcação aparece como texto.

## Regra

Quando uma alteração OpenSpec é arquivada, o seu item entra aqui, na versão a que pertence, ou passa de *planeada* para *lançada*. As versões ficam da mais recente para a mais antiga.

## 2026.12 · 2026-12 · planeada
Tradução do catálogo, produção na infraestrutura da AEP e verificações em aparelhos reais.

### Novo
- Conteúdo do catálogo em inglês e francês (alteração: catalogue-translations)
- Produção em Azure, na infraestrutura da AEP (alteração: migrate-production-to-azure)

### Melhorado
- Verificação com leitor de ecrã e com telemóveis reais das páginas principais (alteração: ux-ui-review-fixes)
- Verificação da página sem ligação e do aviso de nova versão em telemóveis reais (alteração: pwa-offline-update-check)

## 2026.11.2 · 2026-11-30 · lançada
Revisão assistida das atividades, interface em três idiomas e área de administração renovada.

### Novo
- Interface em português, inglês e francês, com seletor de idioma (alteração: multilingual-interface)
- Revisão das atividades por um revisor assistido, com fila para aceitar ou rejeitar cada sugestão (alteração: activity-review-agent)
- Desafios: a atividade mostra se cumpre o desafio por completo ou só em parte, e a revisão propõe as duas situações (alteração: challenge-partial-match)
- Estatísticas de cobertura dos objetivos e dos desafios, por divisão, com lacunas e exportação para Excel (alteração: admin-revamp)
- Ranking das atividades mais e menos usadas em programas (alteração: admin-revamp)
- Lista de atividades do administrador com pesquisa, filtros, o que falta em cada atividade, ações em lote, duplicar e confirmação ao apagar (alteração: admin-revamp)
- Formatos e focos próprios, com mudança das atividades antes de apagar um valor (alteração: admin-revamp)
- Substituição das imagens das atividades por ficheiros com o código da atividade

### Melhorado
- Acessibilidade: ligação para saltar para o conteúdo, alvos de toque de 44 px no telemóvel, validação por passos no editor de atividades (alteração: ux-ui-review-fixes)
- Segurança: cabeçalhos de segurança, verificação de origem nos pedidos e testes de acesso a todas as rotas (alteração: security-testing)

### Corrigido
- A pesquisa com caracteres especiais já não devolve resultados a mais nem erros

## 2026.11.1 · 2026-11-11 · lançada
Catálogo completo, filtros novos e eventos eAEP.

### Novo
- Catálogo com 1 080 atividades, formatos e focos (alteração: baseline-activity-load)
- Formato e foco em todo o produto (alteração: format-focus-everywhere)
- Objetivos da Matriz de Progresso por divisão (alteração: progress-matrix-objectives)
- Criação de eventos no eAEP a partir de um programa (alteração: orgo-event-revamp)
- Aplicação instalável no telemóvel (alteração: mobile-pwa)
- Estatísticas de utilização para os administradores (alteração: admin-usage-analytics)

### Melhorado
- Filtros do catálogo: divisões, duração e árvore de objetivos (alteração: catalogue-filters-refresh)
- Alinhamento com a folha de referência (alteração: reference-sheet-alignment)
- Carregamento de imagens de atividades para o Azure Blob (alteração: azure-blob-uploads)

## 2026.09 · 2026-09-06 · lançada
Primeira versão completa para os dirigentes.

### Novo
- Catálogo de atividades, programas com horário e exportação para Excel e PDF
- Início de sessão com o eAEP
- Avaliações e comentários, sugestões de alteração e reportes (alteração: user-feedback-ratings)
- Galeria de programas públicos e programas como modelo (alteração: public-program-gallery)
- Atividades propostas por membros (alteração: user-generated-activities)

### Melhorado
- Nova imagem de marca (alteração: apply-new-brand)
- Disposição para telemóvel (alteração: mobile-layout)
