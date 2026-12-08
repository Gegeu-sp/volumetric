# Feature Specification: Leitura Visual Resiliente e Contabilização de Volume Multi-Ciclo

**Feature Branch**: `003-multi-cycle-volume-vision`

**Created**: 2026-12-08

**Status**: Draft

**Input**: User description: "Analisando com Ollama local (qwen2.5vl:3b)... nao esta Extraindo texto/visão localmente e aplicando o contrato JSON com seu dicionário de grupamentos. Na parte de enviar imagem do treino que precisa acontecer tem a primeira imagem que a estrutura do treino e a segunda imagem que é o registro de execução que é série repetições e carga lá na imagem 2 já tem a quantidade de ciclos e qual é a forma de distribuição de repetição por ciclo então precisa identificar para também contabilizar esse volume também não só da de uma sessão seria de todos os ciclos entendeu e tá dando um erro na hora de fazer o JSON"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Extração Confiável das Duas Imagens sem Falhas de Estruturação (Priority: P1)

Como treinador utilizando leitura visual local ou em nuvem, quero enviar a Imagem 1 (estrutura do treino com a lista de exercícios) e a Imagem 2 (registro de execução com ciclos, séries, repetições e cargas) e receber a ficha estruturada com o dicionário de grupamentos musculares aplicado automaticamente, sem que a leitura falhe por pequenas variações de escrita, unidades de carga ou densidade das capturas.

**Why this priority**: Sem a extração bem-sucedida e estável das duas imagens enviadas, o fluxo automático trava antes da Etapa de Revisão e impede o usuário de quantificar qualquer volume de treino.

**Independent Test**: Pode ser testado enviando duas capturas reais de uma ficha densa com o provedor local habilitado e verificando que o sistema conclui a extração, aplica o dicionário de grupamentos musculares a cada exercício e abre a tela de Revisão Obrigatória sem erros de formatação.

**Acceptance Scenarios**:

1. **Given** um aluno selecionado e duas capturas válidas enviadas (Imagem 1 com estrutura e Imagem 2 com execução), **When** o treinador aciona a transcrição visual (local ou em nuvem), **Then** o sistema interpreta ambas as telas conjuntamente, normaliza variações de escrita, acentuação ou unidades de carga (como `"25 kg"`, `"0"` ou ausente) e entrega os exercícios mapeados ao dicionário muscular na tela de Revisão.
2. **Given** uma resposta visual com diferenças menores de nomenclatura para tipo de exercício, grupamento sugerido ou marcações de formatação ao redor dos dados estruturados, **When** o sistema valida e higieniza os dados extraídos, **Then** os termos válidos equivalentes são convertidos para as categorias oficiais do sistema e aplicados antes de exibir a Revisão.
3. **Given** falha real de indisponibilidade, tempo esgotado ou captura ilegível sem exercícios identificáveis, **When** a extração falha, **Then** o sistema exibe mensagem clara em português explicando o ocorrido e preserva o aluno selecionado, as duas imagens anexadas e as configurações escolhidas.

---

### User Story 2 - Detecção Automática de Todos os Ciclos e Distribuição de Repetições na Imagem 2 (Priority: P1)

Como treinador, ao enviar a Imagem 2 contendo o registro de ciclos da ficha (por exemplo, Ciclo 1, Ciclo 2, Ciclo 3... até N ciclos), quero que o sistema identifique automaticamente quantos ciclos existem na imagem e qual é a distribuição de séries, repetições e cargas de cada ciclo, para contabilizar o volume completo de toda a periodização em vez de apenas uma única sessão isolada.

**Why this priority**: Nas capturas de sistemas de academia, a Imagem 2 já traz a progressão ou distribuição completa de séries e repetições ao longo de vários ciclos; ignorar os demais ciclos distorce o volume total real prescrito ou executado pelo aluno.

**Independent Test**: Pode ser testado enviando uma Imagem 2 com múltiplos ciclos (por exemplo, Ciclo 1 em 3x8, Ciclo 2 em 3x10, Ciclo 3 em 4x10 e Ciclo 4 em 3x12) e verificando que a pré-visualização detecta os 4 ciclos com suas respectivas distribuições por exercício e calcula tanto o volume individual de cada ciclo quanto o acumulado de todos os ciclos.

**Acceptance Scenarios**:

1. **Given** uma Imagem 2 contendo cabeçalhos e colunas de múltiplos ciclos (ex.: Ciclo 1 com 3x10, Ciclo 2 com 3x12, Ciclo 3 com 4x10), **When** o sistema realiza a leitura cruzada entre Imagem 1 e Imagem 2, **Then** identifica a quantidade total de ciclos presentes e registra, para cada exercício, as séries, repetições e carga correspondentes a cada ciclo detectado.
2. **Given** que o treinador escolheu considerar um ciclo específico ou considerar todos os ciclos na etapa de envio, **When** seleciona "Todos os ciclos detectados" (ou regra equivalente de período completo), **Then** todos os ciclos ativos encontrados na Imagem 2 são pré-selecionados para entrar na contabilização do volume acumulado.
3. **Given** uma Imagem 2 em que alguns ciclos estão preenchidos (ex.: Ciclos 1 a 3) e outros espaços de ciclo estão em branco, **When** o sistema interpreta a grade, **Then** contabiliza apenas os ciclos com prescrição ou execução preenchida, sem inventar séries para ciclos vazios.
4. **Given** variações de repetições entre exercícios dentro do mesmo ciclo (ex.: padrão 3x12 no cabeçalho do ciclo, mas exercício específico prescrito como 2x10 ou 3x15), **When** a leitura cruza os valores, **Then** preserva a distribuição específica de cada exercício em cada ciclo em vez de sobrescrever tudo cegamente pelo cabeçalho.

---

### User Story 3 - Revisão Humana Obrigatória Multi-Ciclo e Cálculo Determinístico Acumulado (Priority: P1)

Como treinador, antes de gravar o treino no histórico do aluno, quero revisar na Etapa 3 todos os exercícios, seus grupamentos musculares e a grade de ciclos detectados, podendo ativar ou desativar ciclos individuais e ajustar séries, repetições ou cargas por ciclo com atualização imediata do volume por ciclo e do volume total acumulado.

**Why this priority**: Mantém o controle total e a precisão exigida pela Revisão Obrigatória, permitindo corrigir eventuais divergências visuais antes da gravação definitiva no histórico do aluno.

**Independent Test**: Pode ser testado abrindo a Etapa 3 com um rascunho contendo 3 ciclos e 4 exercícios, desmarcando um ciclo e alterando a carga de um exercício em outro ciclo, confirmando que séries totais, repetições acumuladas e tonelagem acumulada por grupamento muscular são recalculadas instantaneamente antes do salvamento.

**Acceptance Scenarios**:

1. **Given** um rascunho carregado na Tela de Revisão com múltiplos ciclos detectados, **When** o treinador visualiza a grade de revisão, **Then** vê claramente quantos ciclos foram detectados, quais estão incluídos no cálculo acumulado e o detalhamento de séries, repetições e carga por exercício em cada ciclo.
2. **Given** um exercício de Aquecimento, Cárdio ou Desaquecimento desmarcado da contagem de volume, **When** o sistema calcula os totais da revisão, **Then** esse exercício é excluído do cálculo em todos os ciclos simultaneamente, mantendo sua presença apenas como registro informativo.
3. **Given** que o treinador altera séries, repetições ou carga em um ciclo específico, ou adiciona/remove um ciclo ou exercício, **When** realiza a edição, **Then** os totais por ciclo, os totais acumulados da ficha e o resumo por segmento muscular são recalculados de forma exata no mesmo instante, sem salvar nada no histórico até o clique explícito de confirmação.

---

### User Story 4 - Dashboard Multi-Ciclo, Evolução por Ciclo e Compatibilidade Retroativa (Priority: P2)

Como treinador, após confirmar a Revisão e salvar uma ficha multi-ciclo, quero visualizar no Dashboard tanto o volume total acumulado de todos os ciclos quanto a visão detalhada ciclo a ciclo por grupamento muscular, sem quebrar treinos antigos ou novos salvos com apenas um ciclo.

**Why this priority**: O diagnóstico muscular depende de enxergar tanto o volume acumulado da periodização completa quanto a progressão entre ciclos individuais, preservando o histórico existente do aluno.

**Independent Test**: Pode ser testado salvando uma ficha com 3 ciclos e abrindo o Dashboard, verificando que os cartões KPI, os gráficos por grupamento muscular, o filtro/comparativo entre ciclos e a exportação textual/impressão refletem tanto o acumulado quanto cada ciclo isoladamente, enquanto sessões legadas de 1 ciclo continuam abrindo normalmente.

**Acceptance Scenarios**:

1. **Given** uma ficha salva com múltiplos ciclos incluídos, **When** o treinador abre o Dashboard dessa ficha, **Then** visualiza os indicadores acumulados (séries válidas totais, repetições totais, tonelagem acumulada, quantidade de ciclos contabilizados e grupamentos ativos) e consegue alternar entre a visão acumulada ("Todos os Ciclos") e cada ciclo individual.
2. **Given** uma ficha com múltiplos ciclos, **When** o treinador exporta o resumo para a área de transferência ou aciona impressão, **Then** o relatório apresenta os totais acumulados por segmento muscular e o resumo de distribuição por ciclo.
3. **Given** um registro antigo salvo antes desta melhoria (com apenas um ciclo único), **When** o treinador o reabre no Dashboard ou histórico do aluno, **Then** todos os cartões, gráficos e totais continuam sendo exibidos com exatidão idêntica ao comportamento anterior.

---

### Edge Cases

- **Ficha com apenas 1 ciclo preenchido**: Quando a Imagem 2 possuir apenas um ciclo ou cabeçalho simples (sem múltiplos ciclos), a leitura deve registrar 1 ciclo ativo e produzir exatamente os mesmos totais de uma sessão única.
- **Ciclos parcialmente preenchidos ou com células vazias**: Se a Imagem 2 mostrar colunas até o Ciclo 6, mas apenas os Ciclos 1, 2 e 3 tiverem dados preenchidos, os Ciclos 4, 5 e 6 não devem inflar o volume com valores inventados (ficando ausentes ou marcados como inativos/vazios para revisão opcional do treinador).
- **Carga não informada em parte dos ciclos**: Um exercício pode ter carga registrada no Ciclo 1 e Ciclo 2, mas estar sem carga no Ciclo 3 ou usar peso corporal (`0` ou vazio). O ciclo sem carga válida continua somando séries e repetições, contribuindo com tonelagem `0` naquele ciclo específico.
- **Sobrecarga visual ou duas capturas de alta resolução**: Quando duas imagens densas de alta resolução são enviadas juntas para análise local, o processamento deve dimensionar o contexto e os limites de leitura de forma suficiente para não cortar a lista ao meio nem gerar estrutura inválida incompleta.
- **Divergência entre número de exercícios nas duas imagens**: Se a Imagem 2 mostrar linhas resumidas ou numeração parcial em relação à Imagem 1, a extração deve alinhar pelo nome/ordem do exercício e sinalizar notas de revisão para conferência humana na Etapa 3.
- **Nenhum exercício principal válido na ficha ou todos os ciclos desmarcados**: O sistema deve impedir o salvamento silencioso de zero exercício ou orientar claramente na Revisão caso todos os ciclos sejam desativados.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema MUST processar conjuntamente a Imagem 1 (estrutura e lista de exercícios) e a Imagem 2 (registro de execução com ciclos, séries, repetições e cargas), tanto via provedor visual local quanto em nuvem, sem falhar por variações menores de formatação, texto auxiliar ao redor da resposta, acentuação, caixa alta/baixa ou strings numéricas com unidade (ex.: `"25 kg"`).
- **FR-002**: O sistema MUST suportar janela de contexto e orçamento de processamento adequados para receber simultaneamente duas imagens reais de alta resolução na extração visual local sem truncar a resposta estruturada.
- **FR-003**: O sistema MUST identificar automaticamente na Imagem 2 todos os ciclos presentes (ex.: Ciclo 1, Ciclo 2, ..., Ciclo N), identificando tanto a distribuição padrão do cabeçalho de cada ciclo quanto exceções individuais por exercício (séries, repetições e carga por ciclo).
- **FR-004**: O sistema MUST contabilizar o volume de **todos os ciclos ativos detectados** quando o treinador selecionar o modo multi-ciclo (padrão recomendado quando múltiplos ciclos forem detectados), permitindo ainda optar por extrair apenas um ciclo específico como na regra anterior.
- **FR-005**: Para cada ciclo incluído de cada exercício, o sistema MUST calcular de forma determinística: repetições do ciclo (`séries × repetições por série`) e tonelagem do ciclo (`séries × repetições por série × carga`, ou `0` quando a carga estiver ausente/nula).
- **FR-006**: O sistema MUST calcular o volume total acumulado de cada exercício e da ficha completa como a soma exata dos respectivos ciclos incluídos e exercícios marcados como válidos para contabilização de volume, mantendo os cálculos de quantificação fora do motor de visão.
- **FR-007**: O sistema MUST cruzar cada exercício extraído com o dicionário personalizável de mapeamentos musculares cadastrado pelo usuário antes de exibir a tela de Revisão Obrigatória, preservando os valores sugeridos quando não houver regra exata e garantindo categorias válidas do sistema.
- **FR-008**: Na Etapa de Revisão Obrigatória (Etapa 3), o treinador MUST visualizar os ciclos detectados e poder incluir/excluir ciclos individuais, adicionar/remover ciclos e editar séries, repetições e cargas por ciclo para cada exercício antes da gravação.
- **FR-009**: O sistema MUST manter estritamente a regra constitucional de zero gravação definitiva no histórico antes da confirmação explícita do treinador na Etapa de Revisão Obrigatória.
- **FR-010**: Ao confirmar o salvamento na Revisão, o sistema MUST persistir a ficha com seus totais acumulados, os valores individuais por ciclo de cada exercício e o retorno bruto original da leitura visual para auditoria.
- **FR-011**: No Dashboard (Etapa 4), o sistema MUST exibir o volume total acumulado de todos os ciclos incluídos, a contagem de ciclos considerados e permitir alternar ou comparar a distribuição de séries, repetições e tonelagem por ciclo individual e por segmento muscular.
- **FR-012**: O sistema MUST manter compatibilidade retroativa total com registros existentes de ciclo único (tanto no histórico quanto no Dashboard e modo de demonstração).
- **FR-013**: Quando ocorrer erro de análise visual, texto ilegível ou tempo limite excedido, o sistema MUST exibir diagnóstico compreensível ao usuário em português (diferenciando indisponibilidade do serviço, tempo esgotado e erro de estruturação da resposta) e preservar aluno, imagens anexadas e preferências configuradas.
- **FR-014**: O modo de demonstração e os textos colados opcionais na Etapa 2 também MUST suportar prescrições com múltiplos ciclos e distribuição diferenciada de repetições entre ciclos.
- **FR-015**: Ao extrair exercícios da Imagem 1 (estrutura do treino), o sistema MUST ignorar colunas auxiliares de ordenação ou duração mínima (como sub-sequência ou tempo sugerido de aquecimento/cárdio) para não gerar prescrições fictícias de séries ou repetições.
- **FR-016**: Ao extrair ciclos e cargas da Imagem 2 (registro de execução), o sistema MUST ler o peso em kg exclusivamente da coluna real de peso e considerar peso igual a `0` ou em branco como ausência de carga, sem confundir colunas de carga percentual ou índices de referência originais/atuais com peso levantado em kg.

### Key Entities

- **Ficha de Treino Multi-Ciclo**: Registro consolidado de uma transcrição revisada para um aluno em determinada data, contendo identificação da parcela/treino, indicação da abrangência de ciclos (ciclo único ou múltiplos ciclos), referências visuais originais, registro bruto auditável da leitura e totais acumulados (séries válidas totais, repetições totais, tonelagem total e quantidade de ciclos contabilizados).
- **Ciclo de Treino**: Subdivisão sequencial identificada na Imagem 2 (ex.: Ciclo 1, Ciclo 2, ..., Ciclo N), possuindo rótulo, padrão de séries/repetições identificado no cabeçalho (quando existente) e indicador de inclusão na contabilização do volume acumulado.
- **Prescrição de Exercício por Ciclo**: Valores específicos de séries, repetições por série e carga opcional (`kg`) associados a um par `(exercício, ciclo)`, com totais derivados deterministicamente (`repetições do ciclo` e `tonelagem do ciclo`).
- **Métrica de Volume por Ciclo e Acumulada**: Visão agregada por segmento muscular (12 grupamentos canônicos) e totais gerais calculada deterministicamente tanto para o acumulado de todos os ciclos incluídos quanto para cada ciclo individualmente.
- **Resultado de Extração Visual Normalizado**: Estrutura intermediária validada após higienização da leitura visual, contendo metadados gerais (aluno detectado, parcela, lista de ciclos identificados) e lista de exercícios com sua distribuição por ciclo pronta para revisão humana.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Pelo menos **95%** das tentativas válidas de transcrição com duas capturas reais (Imagem 1 + Imagem 2) na análise visual local ou em nuvem chegam à Etapa de Revisão Obrigatória sem abortar por erro de formatação estrutural ou pequenas variações de escrita/unidade.
- **SC-002**: Em fichas de treino contendo entre 2 e 6 ciclos preenchidos na Imagem 2, o sistema identifica corretamente a quantidade de ciclos ativos e as séries/repetições de cada ciclo em pelo menos **90%** dos exercícios antes mesmo do ajuste manual na Revisão.
- **SC-003**: **100%** das métricas acumuladas exibidas na Revisão Obrigatória, no histórico do aluno, no Dashboard e na exportação coincidem exatamente com a soma determinística dos ciclos incluídos e exercícios marcados como válidos para volume.
- **SC-004**: O treinador consegue enviar as duas capturas, revisar todos os ciclos na Etapa 3, salvar o treino e consultar o volume acumulado e por ciclo no Dashboard em menos de **3 minutos** por ficha.
- **SC-005**: **100%** das fichas históricas salvas anteriormente no formato de ciclo único permanecem acessíveis no histórico e exibem métricas idênticas no Dashboard sem necessidade de migração manual pelo usuário.
- **SC-006**: Em cenários simulados ou reais de falha da leitura visual, **0%** das imagens já enviadas ou seleção de aluno são perdidos na tela, permitindo nova tentativa imediata ou preenchimento/edição manual.

## Assumptions

- Quando a Imagem 2 apresenta grade fixa de múltiplos ciclos (ex.: colunas Ciclo 1 a Ciclo 6), apenas os ciclos com séries e repetições efetivamente preenchidas são considerados ciclos ativos iniciais; colunas completamente vazias não entram no cálculo acumulado salvo se o treinador adicioná-las manualmente na Revisão.
- Se apenas uma imagem for enviada (ex.: somente Imagem 1 sem grade de ciclos) ou se a Imagem 2 trouxer apenas 1 ciclo, o modelo multi-ciclo trata naturalmente o caso como 1 ciclo ativo, mantendo paridade completa com o fluxo de sessão única.
- Quando a Imagem 2 informa um padrão geral no cabeçalho do ciclo (ex.: "3x12") e um exercício específico mostra outra prescrição naquela coluna de ciclo, a prescrição específica do exercício prevalece sobre o cabeçalho naquele ciclo.
- Exercícios marcados como fora da contabilização de volume (como Aquecimento, Cárdio ou Desaquecimento quando a opção estiver ativa) permanecem visíveis na ficha para documentação, mas contribuem com `0` séries, `0` repetições e `0 kg` de tonelagem em todos os ciclos.
- O tempo limite configurado para análise visual local considera modelos operando em hardware pessoal com duas capturas de tela de alta resolução.
