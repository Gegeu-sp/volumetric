# Feature Specification: Provedor de IA Local e Comparativo de Desempenho de Modelos (VoluMetric)

**Feature Branch**: `002-local-ai-provider`

**Created**: 2026-12-08

**Status**: Draft

**Input**: User description: "colocar esta ia que tenho no pc ve qula desempenha melhor — modelos locais instalados: moophlo/MistralRP-Noromaid-uncensored-Mistral-7B-GGUF:latest, GandalfBaum/mistralDAN:latest, srchmnmichael/qwen3.5-9B-uncensored:latest, mistral:7b, qwen2.5:3b"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Seleção de IA Local e Transcrição de Treino sem Dependência de Nuvem (Priority: P1)

Como profissional de Educação Física, quero escolher utilizar a inteligência artificial instalada no meu próprio computador como alternativa ao provedor em nuvem na etapa de envio de imagens, selecionar um dos modelos locais disponíveis e gerar o rascunho estruturado de exercícios para a Tela de Revisão Obrigatória, para operar sem custos por requisição e mantendo os dados dos alunos localmente.

**Why this priority**: Permite substituir ou complementar imediatamente o provedor em nuvem usando o hardware local do treinador sem quebrar o fluxo principal de 4 etapas do VoluMetric.

**Independent Test**: Pode ser testada selecionando um aluno, alternando o provedor de transcrição para "IA Local", escolhendo um modelo local disponível na lista descoberta automaticamente, enviando imagens (ou texto da ficha) e confirmando que o rascunho estruturado chega à Etapa 3 (Revisão Obrigatória) sem persistir nada no histórico antes da confirmação humana.

**Acceptance Scenarios**:

1. **Given** que o serviço de IA local está em execução no computador do usuário, **When** o treinador acessa a Etapa 2 (Imagens) e seleciona o provedor "IA Local", **Then** o sistema lista automaticamente todos os modelos locais instalados exibindo nome, tamanho aproximado e indicação de modo suportado ("Visão Direta" ou "Texto + Leitura Prévia de Imagem").
2. **Given** que o treinador seleciona um modelo local compatível, define data, regra de ciclo e envia uma ou duas imagens do treino, **When** ele aciona a transcrição, **Then** o sistema processa o treino localmente, aplica o dicionário personalizável de segmentos musculares e encaminha o rascunho estruturado para a Etapa 3 (Revisão Obrigatória).
3. **Given** que o treinador prefere voltar ao provedor em nuvem, **When** ele altera o seletor de provedor para "IA em Nuvem", **Then** o fluxo original em nuvem volta a operar normalmente sem perda dos dados do aluno nem das imagens carregadas.

---

### User Story 2 - Benchmark e Comparativo de Desempenho entre Modelos Locais (Priority: P1)

Como profissional de Educação Física, quero executar um comparativo automatizado entre os modelos de IA instalados no meu computador usando a mesma ficha de treino (de referência ou capturas reais), para descobrir com métricas objetivas qual modelo local entrega melhor precisão estrutural e velocidade antes de defini-lo como padrão.

**Why this priority**: O usuário possui múltiplos modelos locais com tamanhos e especializações distintas; sem um comparativo objetivo, a escolha do melhor modelo seria tentativa e erro.

**Independent Test**: Pode ser testada abrindo o painel de Comparativo de Modelos Locais, selecionando dois ou mais modelos instalados, executando a rodada de benchmark sobre o caso de referência e verificando o ranking resultante com tempo de resposta, validade estrutural, taxa de acerto e botão para definir o vencedor como modelo padrão.

**Acceptance Scenarios**:

1. **Given** que existem dois ou mais modelos locais instalados e descobertos, **When** o treinador seleciona os modelos desejados no painel de Comparativo e inicia o benchmark com a ficha de referência (ou entrada própria), **Then** o sistema executa cada modelo sequencialmente (para não disputar recursos do computador ao mesmo tempo) exibindo progresso por modelo.
2. **Given** que a execução do benchmark foi concluída, **When** o painel exibe o resultado, **Then** cada modelo avaliado apresenta: status de conformidade estrutural (válido/inválido), pontuação de qualidade de extração (exercícios detectados, séries, repetições, cargas e tipos corretos), tempo total de resposta em segundos e classificação ordenada do melhor para o pior.
3. **Given** que o ranking aponta o modelo vencedor, **When** o treinador clica em "Usar como Padrão" em qualquer modelo aprovado do ranking, **Then** esse modelo passa a ser selecionado automaticamente nas próximas transcrições locais.

---

### User Story 3 - Modo Híbrido para Modelos Somente Texto e Alertas de Compatibilidade (Priority: P2)

Como profissional de Educação Física, quero que o sistema funcione mesmo quando os modelos instalados no meu computador não possuem visão nativa de imagens, realizando automaticamente a leitura prévia do texto das capturas (ou aceitando texto colado da ficha) e me alertando quando um modelo local não for adequado para extração estruturada.

**Why this priority**: Modelos locais puramente textuais são muito comuns em computadores pessoais; oferecer extração híbrida e avisos claros evita falhas silenciosas e permite uso imediato dos modelos já instalados.

**Independent Test**: Pode ser testada escolhendo um modelo local classificado como "Somente Texto", enviando imagens da ficha (ou colando texto copiado do sistema da academia), verificando que a leitura prévia alimenta o modelo local e gera o rascunho estruturado, além de verificar o alerta visual em modelos marcados como inadequados (ex.: perfis de conversa criativa ou resposta alterada).

**Acceptance Scenarios**:

1. **Given** que o treinador seleciona um modelo local sem capacidade nativa de visão, **When** ele envia capturas de tela da ficha de treino, **Then** o sistema executa automaticamente a etapa de leitura prévia de texto das imagens e encaminha esse conteúdo com as regras de ciclo e taxonomia muscular para o modelo local estruturar os exercícios.
2. **Given** que o treinador possui o texto da ficha copiado da tela da academia, **When** ele cola o texto no campo opcional de entrada textual na Etapa 2 e aciona a IA local, **Then** o modelo local estrutura diretamente os exercícios sem depender de leitura de imagem.
3. **Given** que o catálogo local contém modelos incompatíveis com extração estruturada (como modelos treinados exclusivamente para interpretação de papéis ou com instruções fixas que alteram o formato de resposta), **When** a lista de modelos locais é exibida, **Then** esses modelos exibem um selo de alerta explicando a limitação sem impedir que o usuário os teste no benchmark caso deseje comprovar o resultado.
4. **Given** que o treinador instala futuramente um modelo local com capacidade nativa de visão, **When** o sistema atualiza a lista de modelos locais, **Then** esse modelo é identificado automaticamente como "Visão Direta" e recebe as imagens diretamente sem etapa intermediária de leitura de texto.

---

### User Story 4 - Resiliência, Cancelamento e Auditoria por Provedor/Modelo (Priority: P3)

Como profissional de Educação Física, quero receber orientações claras caso o serviço de IA local esteja indisponível ou demore além do esperado, poder cancelar uma execução demorada e manter registrado na auditoria da sessão qual provedor e modelo gerou cada transcrição.

**Why this priority**: Modelos locais variam muito em tempo de resposta dependendo do hardware; mensagens acionáveis, proteção contra travamento e rastreabilidade do modelo garantem uso confiável no dia a dia.

**Independent Test**: Pode ser testada simulando serviço local desligado, modelo com resposta estrutural inválida e salvamento de sessão transcrita localmente, verificando mensagens claras, preservação do estado da tela e registro do provedor/modelo na auditoria da sessão salva.

**Acceptance Scenarios**:

1. **Given** que o serviço de IA local não está em execução ou está inacessível, **When** o treinador seleciona "IA Local" ou aciona a transcrição/benchmark, **Then** o sistema informa claramente que o serviço local está offline e oferece ações rápidas para tentar reconectar, alternar para a IA em nuvem, carregar o exemplo offline ou preencher manualmente.
2. **Given** que um modelo local ultrapassa o tempo limite configurado ou retorna uma resposta fora do formato esperado, **When** o erro ocorre, **Then** o sistema interrompe a espera com segurança, informa o ocorrido sem perder o aluno nem as imagens selecionadas e permite trocar de modelo ou seguir manualmente.
3. **Given** que uma sessão foi transcrita por IA local e validada pelo treinador na Etapa 3, **When** a sessão é salva no histórico, **Then** o registro de auditoria da sessão guarda o retorno bruto da transcrição junto com a identificação do provedor ("local" ou "nuvem") e do nome do modelo utilizado.

---

### Edge Cases

- **Serviço local rodando sem nenhum modelo instalado**: A interface deve informar que o serviço está ativo, mas sem modelos disponíveis, orientando o usuário a instalar um modelo compatível ou utilizar o provedor em nuvem/manual.
- **Modelo local somente texto com imagem borrada ou vazia**: Se a leitura prévia de texto extrair conteúdo vazio ou insuficiente, o sistema deve avisar claramente antes de chamar o modelo local, sugerindo nova imagem, entrada de texto manual ou modelo com visão direta.
- **Modelo local devolvendo texto livre ou blocos extras fora do contrato** (ex.: prefixos de conversa ou blocos de raciocínio): O sistema deve tentar isolar o bloco estruturado quando seguro e, se ainda violar o contrato canônico, classificar a tentativa como "Formato Inválido" no benchmark ou apresentar erro claro na transcrição sem salvar dados corrompidos.
- **Execução concorrente de múltiplos modelos no mesmo PC**: O benchmark deve executar um modelo por vez (sequencialmente) para evitar esgotamento de memória do computador e distorção das medições de latência.
- **Troca de modelo durante a espera / cancelamento pelo usuário**: O usuário deve poder cancelar um benchmark em andamento, preservando os resultados dos modelos já finalizados.
- **Nenhum modelo atinge validade estrutural no benchmark**: O comparativo deve exibir todos os erros registrados sem eleger vencedor falso, recomendando modelos compatíveis ou o provedor em nuvem.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema MUST permitir selecionar o provedor de transcrição na Etapa 2 entre "IA em Nuvem" e "IA Local", preservando a obrigatoriedade da Revisão Humana (Etapa 3) e a proibição de persistir sessões automaticamente antes da confirmação do treinador.
- **FR-002**: O sistema MUST consultar dinamicamente o serviço de IA local configurado para listar os modelos instalados no computador do usuário, exibindo nome do modelo, tamanho aproximado e modo de operação detectado (`Visão Direta` ou `Texto + Leitura Prévia`).
- **FR-003**: O sistema MUST classificar cada modelo local descoberto com um selo de adequação (`Recomendado`, `Compatível` ou `Não Recomendado`) com base em sua capacidade detectada e características conhecidas (alertando quando um modelo é somente texto, de conversação/roleplay ou altera o formato de saída).
- **FR-004**: O sistema MUST enviar as imagens diretamente ao modelo local quando este possuir capacidade nativa de visão, respeitando a mesma regra de ciclo (`Cabeçalho` ou `Ciclo 1` a `Ciclo 6`), a taxonomia de 12 segmentos musculares e a preferência de exclusão automática de aquecimentos/cárdio/desaquecimentos.
- **FR-005**: Quando o modelo local selecionado não possuir capacidade nativa de visão, o sistema MUST executar automaticamente uma etapa prévia de extração de texto local a partir das imagens enviadas (sem enviar imagens para serviços externos) e passar o texto extraído ao modelo local para estruturação e cruzamento das fichas.
- **FR-006**: O sistema MUST oferecer, no modo de IA Local, um campo opcional para colar texto da ficha de treino (Estrutura e/ou Execução) para estruturação direta pelo modelo local selecionado sem necessidade de captura de imagem.
- **FR-007**: O sistema MUST validar toda resposta produzida por qualquer modelo local contra o mesmo contrato estruturado de transcrição já adotado pelo VoluMetric e aplicar a tabela personalizável de mapeamento muscular (`exercise_muscle_mappings`) com prioridade sobre a sugestão do modelo.
- **FR-008**: O sistema MUST disponibilizar um modo de **Benchmark Comparativo de Modelos Locais** permitindo selecionar dois ou mais modelos instalados e executá-los sequencialmente sobre uma mesma entrada de teste (ficha de referência padrão com gabarito conhecido ou imagens/texto fornecidos pelo treinador).
- **FR-009**: Para cada modelo avaliado no benchmark, o sistema MUST registrar e exibir: tempo total de resposta (segundos), validade do formato estruturado (`Válido` / `Inválido`), quantidade de exercícios extraídos, pontuação de aderência ao gabarito quando usado o caso de referência (presença dos exercícios, precisão de séries, repetições, cargas e classificação de tipos) e eventual mensagem de erro.
- **FR-010**: O sistema MUST ordenar automaticamente os resultados do benchmark priorizando modelos com formato válido, maior pontuação de qualidade e menor tempo de resposta, destacando o modelo vencedor e oferecendo uma ação direta para defini-lo como modelo local padrão.
- **FR-011**: O sistema MUST permitir cancelar um benchmark em andamento, mantendo visíveis os resultados já concluídos dos modelos anteriores.
- **FR-012**: O sistema MUST aplicar tempo limite configurável por chamada à IA local e exibir mensagens claras e acionáveis quando o serviço local estiver offline, sem modelos instalados, lento demais ou retornar resposta inválida, mantendo disponíveis as alternativas de nuvem, exemplo offline e preenchimento manual.
- **FR-013**: O sistema MUST persistir a preferência de provedor e modelo local padrão escolhidos pelo usuário e incluir na auditoria da sessão salva (`raw_ai_response`) o identificador do provedor (`cloud` ou `local`), o nome do modelo utilizado e o modo de extração (`vision`, `hybrid-ocr` ou `text`).

### Key Entities *(include if feature involves data)*

- **Provedor de IA (`AI Provider Preference`)**: Configuração ativa escolhida pelo treinador indicando se a transcrição usa o serviço em nuvem ou o serviço local, qual modelo local é o padrão e o tempo limite por execução.
- **Modelo Local Descoberto (`Local Model Descriptor`)**: Metadados retornados pela inspeção do serviço local: identificador do modelo, tamanho, suporte nativo a visão, modo de extração aplicável (`Visão Direta` ou `Texto + Leitura Prévia`) e classificação de recomendação com justificativa.
- **Execução de Benchmark (`Benchmark Run`)**: Sessão comparativa composta pela entrada avaliada (caso de referência com gabarito ou entrada personalizada), lista de modelos selecionados, status da execução (`em andamento`, `concluído`, `cancelado`) e lista ordenada de Resultados por Modelo.
- **Resultado por Modelo (`Model Benchmark Result`)**: Métricas individuais de um modelo dentro de um Benchmark: nome do modelo, modo usado, latência em milissegundos/segundos, validade estrutural, contagem de exercícios extraídos, pontuação de precisão (`0` a `100` no caso de referência), resumo de divergências/erros e rascunho resultante passível de inspeção na Tela de Revisão.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Com o serviço de IA local ativo, 100% dos modelos instalados no computador são descobertos e classificados por capacidade (`Visão Direta` vs. `Texto + Leitura Prévia`) em menos de 3 segundos.
- **SC-002**: O treinador consegue comparar ao menos 3 modelos locais instalados usando a ficha de referência e identificar objetivamente o modelo de melhor pontuação e velocidade em um único fluxo guiado sem editar arquivos de configuração.
- **SC-003**: 100% das transcrições geradas por modelos locais passam obrigatoriamente pela Tela de Revisão (Etapa 3) e produzem métricas determinísticas idênticas no Dashboard, sem nenhuma gravação automática no histórico.
- **SC-004**: 100% das transcrições geradas localmente com o modo de privacidade local não enviam imagens nem texto de fichas de alunos para serviços externos em nuvem.
- **SC-005**: Em 100% dos casos em que o serviço local está desligado ou um modelo retorna formato inválido, o sistema apresenta feedback acionável em menos de 5 segundos (ou dentro do timeout configurado) e preserva intactos o aluno selecionado e as imagens já carregadas.

## Assumptions

- **Serviço Local Pré-Instalado**: O treinador já possui o serviço de IA local instalado e em execução no mesmo computador onde acessa o VoluMetric (em ambiente local de desenvolvimento ou servidor local da academia).
- **Hardware do Usuário**: Como modelos locais competem por memória RAM/VRAM do computador, o benchmark executa cada modelo sequencialmente (nunca em paralelo) para obter tempos de resposta realistas e evitar travamentos.
- **Compatibilidade com Modelos Atuais e Futuros**: O desenho híbrido (leitura prévia de texto local + modelo textual local) garante aproveitamento imediato dos modelos somente texto já instalados no PC, enquanto o suporte a visão direta ativa-se automaticamente assim que um modelo multimodal local for instalado.
- **Alinhamento de Governança**: Como a Constituição atual (Princípio II) privilegia LLM multimodal em nuvem (`gemini-3-flash-preview`), o planejamento técnico (`/speckit-plan`) deverá registrar explicitamente a extensão de governança para execução local offline (incluindo o modo híbrido para modelos locais somente texto) ou propor emenda pontual à Constituição via `/speckit-constitution` antes da implementação.
