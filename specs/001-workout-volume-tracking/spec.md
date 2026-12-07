# Feature Specification: Gestão de Alunos e Quantificação de Volume de Treino (VoluMetric)

**Feature Branch**: `001-workout-volume-tracking`

**Created**: 2026-12-07

**Status**: Draft

**Input**: User description: "descrevendo os requisitos funcionais do MVP inicial (gestão de alunos, upload das 2 imagens, revisão obrigatória e dashboard de volume). Especificar e planejar a arquitetura completa de produção (frontend React + TypeScript, API REST FastAPI ou NestJS, schema PostgreSQL com students, exercise_muscle_mappings, workout_sessions e workout_exercises, armazenamento S3-compatível e integração backend com gemini-3-flash-preview)"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Cadastro de Alunos e Gestão de Histórico (Priority: P1)

Como profissional de Educação Física, quero cadastrar, buscar, editar e selecionar meus alunos por nome e código identificador único, bem como consultar e gerenciar o histórico cronológico de treinos quantificados de cada aluno, para acompanhar a evolução de volume de forma organizada e sem misturar registros.

**Why this priority**: Toda sessão de treino precisa estar vinculada a um aluno válido. Sem o cadastro e seleção de alunos, não existe contexto para registrar treinos nem consultar histórico.

**Independent Test**: Pode ser testada isoladamente cadastrando um aluno, buscando-o por nome e código, editando seus dados, visualizando o estado vazio do histórico e verificando que o sistema impede avançar para o envio de imagens quando nenhum aluno está selecionado.

**Acceptance Scenarios**:

1. **Given** que o treinador está na etapa inicial de Alunos, **When** ele preenche nome completo, código identificador único (digitado ou gerado automaticamente) e observação opcional e salva, **Then** o aluno é adicionado à lista, selecionado automaticamente e exibido no painel de detalhes com indicador de aluno ativo no topo.
2. **Given** que já existe um aluno cadastrado com o código `14098`, **When** o treinador tenta cadastrar ou editar outro aluno usando o mesmo código `14098`, **Then** o sistema bloqueia a operação e exibe uma mensagem de erro informando que o código já está em uso.
3. **Given** que existem múltiplos alunos cadastrados, **When** o treinador digita parte do nome ou do código no campo de busca, **Then** a lista é filtrada imediatamente exibindo apenas os alunos correspondentes.
4. **Given** que um aluno selecionado possui sessões de treino registradas, **When** o treinador visualiza o painel do aluno, **Then** as sessões aparecem ordenadas da data mais recente para a mais antiga com resumo de séries, repetições, tonelagem e quantidade de grupamentos, além de ações para abrir o Dashboard ou excluir a sessão mediante confirmação explícita.

---

### User Story 2 - Envio de Imagens do Treino e Transcrição Automática Assistida (Priority: P1)

Como profissional de Educação Física, quero enviar duas capturas de tela da ficha de treino do aluno (uma com a estrutura/lista de exercícios e outra com a execução de ciclos, séries, repetições e cargas), escolher a regra de ciclo e iniciar a leitura automática para obter rapidamente um rascunho estruturado de exercícios sem digitar tudo manualmente.

**Why this priority**: A transcrição automatizada a partir das duas telas complementares de sistemas de academia é a proposta central de valor do VoluMetric, eliminando trabalho manual repetitivo.

**Independent Test**: Pode ser testada selecionando um aluno, enviando uma ou duas imagens válidas (por clique ou arrastar e soltar), escolhendo uma regra de ciclo e acionando a transcrição automática (ou o modo de exemplo demonstrativo e o preenchimento manual), verificando a geração correta do rascunho na etapa de revisão.

**Acceptance Scenarios**:

1. **Given** que um aluno está selecionado e o treinador está na etapa de Imagens, **When** ele seleciona ou arrasta uma imagem válida no campo de Estrutura (Imagem 1) e outra no campo de Execução (Imagem 2), **Then** o sistema exibe a pré-visualização e o nome de cada arquivo com opção de remover individualmente.
2. **Given** que o treinador tenta enviar um arquivo que não seja imagem válida, **When** o arquivo é selecionado ou solto na área de envio, **Then** o sistema rejeita o arquivo e exibe um aviso claro sem alterar os arquivos válidos já carregados.
3. **Given** que pelo menos uma imagem foi enviada, a data do treino foi definida e uma regra de ciclo foi selecionada, **When** o treinador aciona a transcrição automática, **Then** o sistema indica andamento do processamento, cruza as informações das imagens, classifica cada exercício por tipo e segmento muscular conforme o dicionário vigente e direciona automaticamente o rascunho para a etapa de Revisão.
4. **Given** que a opção de desmarcar automaticamente aquecimentos e alongamentos está ativada, **When** a transcrição identifica exercícios classificados como `Aquecimento`, `Cárdio` ou `Desaquecimento`, **Then** esses exercícios chegam à etapa de Revisão desmarcados para o cálculo de volume, enquanto exercícios do tipo `Principal` chegam marcados.
5. **Given** que o serviço de transcrição automática está indisponível ou o treinador não possui imagens no momento, **When** ocorre falha após as tentativas automáticas ou o treinador opta pelo preenchimento manual ou modo de demonstração, **Then** o sistema exibe mensagem clara e permite avançar para a etapa de Revisão sem perda do aluno selecionado nem da data informada.

---

### User Story 3 - Revisão Humana Obrigatória e Validação da Transcrição (Priority: P1)

Como profissional de Educação Física, quero revisar, conferir frente às imagens originais e corrigir qualquer dado extraído (exercícios, equipamentos, tipos, segmentos musculares, séries, repetições, cargas e inclusão no volume) antes de salvar o treino, para garantir total precisão nas métricas registradas.

**Why this priority**: A revisão humana obrigatória é uma regra inegociável do produto para evitar que interpretações imprecisas de tabelas densas contaminem o histórico e o volume prescrito.

**Independent Test**: Pode ser testada carregando um rascunho (via transcrição, demonstração ou entrada manual), editando séries, repetições, cargas e inclusão no volume, adicionando e removendo linhas, conferindo a atualização em tempo real dos totais prévios e salvando a sessão no histórico do aluno.

**Acceptance Scenarios**:

1. **Given** que uma transcrição automática foi concluída, **When** o rascunho é apresentado ao treinador, **Then** a sessão ainda não é persistida no histórico do aluno até que o treinador clique explicitamente em salvar na etapa de Revisão.
2. **Given** que o treinador está na etapa de Revisão com imagens enviadas na etapa anterior, **When** ele aciona a opção de visualizar imagens enviadas, **Then** ambas as capturas originais são exibidas em painel de conferência para comparação direta com a tabela editável.
3. **Given** que o treinador altera séries, repetições, carga em quilogramas ou a marcação de inclusão no volume de um exercício na tabela, **When** o valor é modificado, **Then** o volume daquela linha e os indicadores prévios da sessão (séries contabilizadas, repetições totais e tonelagem estimada) são recalculados imediatamente.
4. **Given** que o treinador adiciona, edita ou remove linhas e clica em salvar com a opção de aprendizado de mapeamento habilitada, **When** existe pelo menos um exercício com nome preenchido, **Then** a sessão validada é salva no histórico do aluno (junto com o registro bruto da transcrição para auditoria, quando aplicável), os ajustes de segmento muscular são incorporados ao dicionário personalizável e o usuário é conduzido ao Dashboard de Volume.

---

### User Story 4 - Dashboard de Quantificação de Volume e Exportação (Priority: P2)

Como profissional de Educação Física, quero visualizar um painel completo de volume da sessão com indicadores totais, gráfico comparativo por segmento muscular, tabela de participação percentual e detalhamento por exercício, além de poder copiar um resumo textual ou imprimir/gerar PDF, para analisar a distribuição de treino e compartilhar resultados com o aluno.

**Why this priority**: Transforma os dados validados em inteligência prática de prescrição e comunicação profissional, entregando o resultado final do fluxo.

**Independent Test**: Pode ser testada abrindo qualquer sessão salva (recém-salva ou selecionada no histórico), verificando os cálculos determinísticos em cada tabela e cartão, alternando a métrica do gráfico entre `Séries`, `Reps` e `Tonelagem`, copiando o resumo textual e acionando a visualização de impressão.

**Acceptance Scenarios**:

1. **Given** que uma sessão foi salva ou selecionada no histórico do aluno, **When** o Dashboard de Volume é aberto, **Then** são exibidos identificação do aluno e da sessão, 4 cartões de indicadores (total de séries válidas, repetições totais, tonelagem total e grupamentos ativos com número de exercícios contabilizados), gráfico por segmento muscular, tabela resumo por segmento com percentual das séries e tabela detalhada por exercício.
2. **Given** que o Dashboard está aberto, **When** o treinador alterna o seletor do gráfico entre `Séries`, `Reps` e `Tonelagem`, **Then** o gráfico atualiza imediatamente os valores e unidades exibidos refletindo os mesmos totais da tabela por segmento.
3. **Given** que a sessão contém exercícios desmarcados do volume (como aquecimento ou alongamento), **When** o Dashboard é renderizado, **Then** esses exercícios aparecem na tabela detalhada com sinalização visual de exclusão e não entram na soma dos cartões, do gráfico nem da tabela por segmento.
4. **Given** que o treinador deseja compartilhar ou arquivar o relatório, **When** ele clica em copiar resumo ou imprimir/PDF, **Then** um resumo textual estruturado é copiado para a área de transferência com confirmação visual, ou o documento é preparado para impressão ocultando controles auxiliares de navegação e ação.

---

### User Story 5 - Gestão Personalizável do Dicionário de Mapeamento Muscular (Priority: P3)

Como profissional de Educação Física, quero consultar, adicionar, editar e excluir regras que associam palavras-chave de exercícios ou equipamentos a segmentos musculares canônicos, para adaptar a classificação automática à nomenclatura utilizada na minha academia.

**Why this priority**: Aumenta progressivamente a precisão da transcrição automática e reduz o tempo gasto em ajustes manuais ao longo do uso contínuo.

**Independent Test**: Pode ser testada abrindo o gerenciador de mapeamento muscular em qualquer etapa, criando uma nova regra de palavra-chave para um segmento canônico, alterando o segmento de uma regra existente, removendo uma regra e verificando que uma nova transcrição aplica a regra cadastrada com prioridade.

**Acceptance Scenarios**:

1. **Given** que o treinador abre o painel de Mapeamento Muscular, **When** ele informa uma palavra-chave e escolhe um dos 12 segmentos musculares canônicos e envia, **Then** a regra é salva imediatamente (atualizando o segmento se a palavra-chave já existir) e passa a aparecer na lista com confirmação visual.
2. **Given** que uma regra existe no dicionário associando uma palavra-chave a um segmento específico, **When** uma nova transcrição processa um exercício cujo nome ou equipamento contém essa palavra-chave (independentemente de maiúsculas/minúsculas), **Then** o sistema atribui prioritariamente o segmento definido no dicionário em vez da sugestão genérica da leitura automática.
3. **Given** que o treinador altera o segmento de uma regra ou a exclui na lista, **When** a ação é executada, **Then** a alteração é persistida imediatamente para todas as transcrições futuras.

---

### Edge Cases

- **Código de aluno duplicado**: Tentar cadastrar ou editar um aluno com código já utilizado por outro cadastro (mesmo variando maiúsculas/minúsculas ou espaços nas extremidades) deve impedir a gravação e informar qual cadastro já ocupa o código.
- **Envio parcial de imagens**: Quando o treinador envia apenas a Imagem 1 ou apenas a Imagem 2, o sistema ainda deve permitir acionar a transcrição com os dados disponíveis na imagem fornecida e encaminhar o rascunho para revisão.
- **Carga ausente, vazia ou zero**: Exercícios realizados apenas com peso corporal ou sem carga registrada devem calcular normalmente séries e repetições totais, atribuindo tonelagem igual a `0` e exibindo indicação neutra ("Sem carga" / `—`) sem erros numéricos.
- **Todos os exercícios excluídos do volume**: Se o treinador desmarcar todos os exercícios de `include_in_volume`, os totais da sessão e percentuais por segmento devem exibir `0` sem erro de divisão por zero.
- **Revisão sem exercícios válidos**: Tentar salvar uma revisão sem linhas ou apenas com linhas sem nome preenchido deve ser bloqueado com orientação clara ao treinador.
- **Guarda de navegação entre etapas**: Tentar acessar diretamente a etapa de Imagens sem aluno selecionado, a etapa de Revisão sem rascunho de exercícios ou o Dashboard sem sessão ativa deve manter o usuário na etapa atual e exibir aviso explicativo.
- **Exclusão da sessão ativa**: Excluir no histórico do aluno a sessão que estava selecionada para o Dashboard deve limpar a referência ativa para evitar exibição de dados inexistentes.
- **Retentativas e indisponibilidade do serviço de visão**: Erros temporários de limite de requisições ou falhas transitórias do serviço externo devem ser retentados automaticamente de forma progressiva antes de reportar erro ao usuário e oferecer entrada manual ou exemplo demonstrativo.
- **Textos especiais em nomes e observações**: Nomes de alunos, exercícios, equipamentos ou observações contendo caracteres especiais ou marcações devem ser exibidos como texto literal seguro, sem quebrar tabelas nem permitir injeção de conteúdo.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema MUST permitir cadastrar, listar, visualizar detalhes e editar alunos com nome completo obrigatório, código identificador único obrigatório (digitado manualmente ou gerado automaticamente) e campo opcional de objetivo/observações.
- **FR-002**: O sistema MUST garantir unicidade do código identificador do aluno (comparação insensível a maiúsculas/minúsculas), impedindo gravação duplicada e exibindo feedback claro ao usuário.
- **FR-003**: O sistema MUST permitir filtrar a lista de alunos em tempo real por nome completo ou código identificador.
- **FR-004**: O sistema MUST exibir o histórico cronológico decrescente de sessões de treino do aluno selecionado, mostrando data, parcela/nome do treino, referência de ciclo, resumo de volume (séries, repetições, tonelagem e grupamentos) e ações para visualizar o Dashboard ou excluir a sessão mediante confirmação prévia.
- **FR-005**: O sistema MUST manter integridade referencial entre alunos, sessões de treino e exercícios, assegurando que toda sessão pertença a um aluno cadastrado e que a exclusão de uma sessão ou aluno remova consistentemente os exercícios associados.
- **FR-006**: O sistema MUST estruturar a experiência principal em 4 etapas sequenciais navegáveis (`1. Aluno`, `2. Imagens`, `3. Revisão`, `4. Dashboard`), exibindo um indicador persistente do aluno ativo e bloqueando avanços quando os pré-requisitos da etapa não estiverem satisfeitos.
- **FR-007**: O sistema MUST permitir o envio de até duas imagens complementares por sessão — Imagem 1 (Estrutura/Lista de Exercícios) e Imagem 2 (Execução/Ciclos/Séries/Repetições/Cargas) — por seleção de arquivo ou arrastar e soltar, exibindo pré-visualização, nome do arquivo e opção de remoção individual.
- **FR-008**: O sistema MUST validar que cada arquivo enviado seja uma imagem válida, rejeitando formatos incompatíveis com notificação clara ao usuário.
- **FR-009**: O sistema MUST permitir configurar, antes da transcrição, a data da sessão (padrão: data atual), a regra de seleção de ciclo (`Padrão do cabeçalho / ciclo mais recente` ou `Ciclo 1` a `Ciclo 6`) e a preferência de excluir automaticamente aquecimentos, cárdio e desaquecimentos do cálculo de volume.
- **FR-010**: O sistema MUST preservar as imagens originais enviadas associadas à sessão — armazenando-as de forma segura com acesso controlado por links temporários no ambiente centralizado — e disponibilizá-las para conferência visual durante a etapa de Revisão.
- **FR-011**: O sistema MUST realizar transcrição automatizada a partir das imagens enviadas, cruzando a lista de exercícios da Imagem 1 com séries, repetições, cargas e ciclos da Imagem 2 para gerar um rascunho estruturado contendo metadados da sessão e lista ordenada de exercícios.
- **FR-012**: O sistema MUST classificar cada exercício extraído em um dos tipos padronizados (`Principal`, `Aquecimento`, `Cárdio`, `Desaquecimento`) e atribuir automaticamente um segmento muscular dentre os 12 grupos canônicos, priorizando correspondência no dicionário personalizável antes da sugestão produzida pela transcrição.
- **FR-013**: O sistema MUST lidar com falhas transitórias do serviço de transcrição por meio de retentativas automáticas progressivas e, em caso de erro persistente, notificar o usuário claramente mantendo acessíveis o preenchimento manual e o carregamento de dados demonstrativos offline.
- **FR-014**: O sistema MUST armazenar o retorno original da transcrição automática vinculado à sessão registrada para rastreabilidade e auditoria, mantendo a transcrição estritamente desacoplada do cálculo final de métricas de volume.
- **FR-015**: O sistema MUST exigir passagem explícita pela Tela de Revisão (Etapa 3) antes que qualquer transcrição seja salva no histórico do aluno ou contabilizada no Dashboard de Volume.
- **FR-016**: O sistema MUST permitir editar na Tela de Revisão os metadados da sessão (data, parcela/nome do treino, ciclo/observação) e todos os atributos de cada exercício (inclusão no volume, nome, equipamento, tipo, segmento muscular, séries, repetições e carga em kg), bem como adicionar novas linhas e remover linhas existentes.
- **FR-017**: O sistema MUST recalcular e exibir em tempo real na Tela de Revisão o total de repetições e tonelagem por linha e os totais prévios da sessão (séries contabilizadas, repetições totais e tonelagem estimada) a cada alteração do usuário.
- **FR-018**: O sistema MUST impedir o salvamento de uma sessão revisada que não possua ao menos um exercício com nome preenchido.
- **FR-019**: O sistema MUST calcular deterministicamente todas as métricas de volume considerando apenas exercícios com inclusão no volume habilitada: `repetições totais do exercício = séries × repetições por série`; `tonelagem do exercício = séries × repetições por série × carga` quando `carga > 0` (caso contrário `0`); totais da sessão e agregados por segmento muscular ordenados de forma decrescente por séries.
- **FR-020**: O sistema MUST apresentar no Dashboard de Volume (Etapa 4): cabeçalho identificando aluno, código, parcela, data e ciclo; 4 cartões de indicadores (total de séries, repetições totais, tonelagem total e grupamentos ativos com contagem de exercícios contabilizados); gráfico comparativo por segmento muscular alternável entre `Séries`, `Reps` e `Tonelagem`; tabela resumo por segmento com percentual das séries; e tabela detalhada por exercício sinalizando itens excluídos do volume.
- **FR-021**: O sistema MUST permitir copiar para a área de transferência um resumo textual estruturado da sessão exibida no Dashboard e imprimir ou gerar PDF com formatação limpa que oculte controles de navegação e botões auxiliares.
- **FR-022**: O sistema MUST manter a taxonomia canônica de 12 segmentos musculares (`Quadríceps`, `Posteriores`, `Glúteos`, `Adutores / Abdutores`, `Panturrilhas`, `Peitoral`, `Dorsais`, `Ombros`, `Bíceps`, `Tríceps`, `Core / Abdômen`, `Cárdio / Mobilidade`), oferecer um conjunto inicial de regras de mapeamento e permitir criar, editar e excluir regras a qualquer momento.
- **FR-023**: O sistema MUST oferecer na Tela de Revisão a opção (marcada por padrão) de aprender ajustes de segmento muscular ao salvar a sessão, atualizando regras existentes ou adicionando novas associações no dicionário personalizável.
- **FR-024**: O sistema MUST operar com localização em português do Brasil (`pt-BR`, datas `DD/MM/AAAA` e formatação numérica local), sanitizar toda entrada textual exibida para evitar execução indevida de conteúdo, proteger dados pessoais dos alunos e impedir que credenciais de serviços externos fiquem expostas ao navegador em ambiente de produção.

### Key Entities *(include if feature involves data)*

- **Aluno (`Student`)**: Representa a pessoa acompanhada pelo treinador. Atributos principais: identificador interno, código identificador único, nome completo, observações/objetivo e carimbos de criação e atualização. Relaciona-se com zero ou muitas Sessões de Treino.
- **Sessão de Treino (`Workout Session`)**: Representa um treino quantificado em uma data específica para um único Aluno. Atributos principais: identificador interno, referência ao Aluno, data do treino, parcela/nome do treino, referência de ciclo, referências às imagens de estrutura e execução, registro bruto da transcrição automática para auditoria, totais consolidados (séries, repetições e tonelagem) e data de criação. Composta por um ou mais Exercícios da Sessão.
- **Exercício da Sessão (`Workout Exercise`)**: Representa cada item da ficha de treino validada em uma Sessão de Treino. Atributos principais: identificador interno, referência à Sessão, ordem sequencial, nome do exercício, equipamento opcional, tipo (`Principal`, `Aquecimento`, `Cárdio`, `Desaquecimento`), segmento muscular canônico, indicador de inclusão no volume, número de séries, repetições por série, carga opcional em quilogramas e métricas derivadas (total de repetições e tonelagem).
- **Mapeamento Muscular (`Exercise Muscle Mapping`)**: Representa uma regra personalizável que vincula uma palavra-chave única (presente no nome ou equipamento do exercício) a um segmento muscular canônico e a um comportamento padrão de inclusão no volume.
- **Transcrição Estruturada (`Structured Transcription`)**: Representa o pacote intermediário retornado pela leitura visual das imagens antes da revisão humana, contendo metadados detectados (nome e código do aluno, parcela, ciclo e notas de confiança) e lista preliminar de exercícios sugeridos.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Um treinador consegue selecionar ou cadastrar um aluno, enviar duas imagens de ficha de treino, revisar os dados extraídos e visualizar o Dashboard de Volume completo em menos de 3 minutos.
- **SC-002**: 100% das sessões salvas apresentam valores exatamente idênticos de séries, repetições e tonelagem entre a prévia da Tela de Revisão, o histórico do aluno, o Dashboard de Volume e o resumo textual copiado.
- **SC-003**: 0% das transcrições geradas automaticamente são gravadas no histórico do aluno ou contabilizadas em métricas sem confirmação explícita do treinador na Tela de Revisão.
- **SC-004**: Pelo menos 90% dos exercícios recorrentes de uma academia são classificados automaticamente no segmento muscular esperado após a primeira rodada de revisão com o aprendizado de mapeamento habilitado.
- **SC-005**: Em 100% dos cenários de indisponibilidade ou erro da transcrição automática, o treinador consegue completar o registro e obter o Dashboard de Volume por meio do preenchimento manual ou do fluxo de demonstração offline, sem perda do aluno selecionado nem da data informada.
- **SC-006**: 100% das sessões presentes no histórico de um aluno podem ser reabertas no Dashboard e exportadas (cópia de resumo textual ou preparação para impressão/PDF) em menos de 10 segundos.

## Assumptions

- **Ator Principal**: O sistema é operado inicialmente por profissionais de Educação Física / treinadores responsáveis por registrar e analisar o volume de treino de seus alunos em navegadores desktop, tablet ou mobile.
- **Cobertura Funcional MVP → Produção**: Todos os requisitos funcionais desta especificação aplicam-se de forma consistente tanto à entrega inicial de validação rápida quanto à arquitetura completa de produção com persistência durável centralizada, armazenamento seguro de imagens e auditoria de transcrições; a definição das tecnologias, organização dos serviços e faseamento de entregas será estabelecida na etapa de planejamento (`/speckit-plan`).
- **Idioma e Unidades de Medida**: Toda a operação, nomenclatura dos 12 segmentos musculares e exportações utilizam português do Brasil (`pt-BR`) e cargas medidas em quilogramas (`kg`).
- **Fora de Escopo nesta Especificação**: Portal de autoatendimento para alunos, biblioteca de vídeos/execução de exercícios, integração direta via conector proprietário com softwares terceiros de academia, gestão financeira/cobrança e hierarquia multi-empresa avançada.
