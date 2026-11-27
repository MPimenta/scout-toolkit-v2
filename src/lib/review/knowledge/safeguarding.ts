/**
 * Safeguarding knowledge for the activity reviewer, taken from three public AEP documents.
 * Entries marked CITAÇÃO are quoted or closely paraphrased; ORIENTAÇÃO is an explanation written for
 * the reviewer (not official AEP text). Review them again when a source document changes.
 *
 * Sources:
 * - Política de Proteção de Crianças e Jovens, v1.0, 2017-06-06 (escoteiros.pt)
 * - Código de Conduta (Política de Proteção de Crianças e Jovens), v1.1, 2017-12-07 (escoteiros.pt)
 * - Regulamento do Programa para Jovens (PPJ), 2023 (escoteiros.pt)
 */
export const SAFEGUARDING_VERSION = '2026-11-27';

export const SAFEGUARDING_SOURCES = [
  { id: 'POL', name: 'Política de Proteção de Crianças e Jovens', version: '1.0', date: '2017-06-06', url: 'https://escoteiros.pt/wp-content/uploads/2017/06/Pol%C3%ADtica-de-Prote%C3%A7%C3%A3o-de-Crian%C3%A7as-e-Jovens_2017.pdf' },
  { id: 'COD', name: 'Código de Conduta', version: '1.1', date: '2017-12-07', url: 'https://escoteiros.pt/wp-content/uploads/2018/02/C%C3%B3digo-de-Conduta_2017.pdf' },
  { id: 'PPJ', name: 'Regulamento do Programa para Jovens', version: '2023', date: '2023', url: 'https://escoteiros.pt/wp-content/uploads/2025/01/RegulamentoPPJ_2023.pdf' },
] as const;

export const SAFEGUARDING_TEXT = `
REGRAS DE PROTEÇÃO (usar para avaliar riscos psicológicos, físicos e mitigação; citar o código da regra na justificação)

[COD-1 | CITAÇÃO | Código de Conduta p.3] Os dirigentes e colaboradores devem assegurar que: não permitem excesso de confiança na relação com crianças e jovens; não permitem atividades ou comportamentos abusivos (rituais de iniciação, praxes); não ficam sozinhos na presença de uma criança ou jovem; não têm comportamentos inadequados de natureza física, verbal ou sexual; não usam comentários sugestivos ou ameaças, mesmo de brincadeira; não tocam em zonas íntimas (por exemplo em situações de higiene).
Aplica-se a: qualquer atividade com contacto físico, iniciação, rituais, desafios de coragem, atividades a pares ou a sós com um adulto.

[COD-2 | CITAÇÃO | Código de Conduta p.4] Transparência: se for necessária privacidade (questão disciplinar, tratamento de um ferimento), o dirigente deve estar sempre visível para outras pessoas e, se necessário, ter mais alguém presente.
Aplica-se a: primeiros socorros, conversas individuais, debriefings individuais.

[COD-3 | CITAÇÃO | Código de Conduta p.4] Contacto físico: os dirigentes que se juntam aos jogos "para perfazer o número" ou incentivar a participação devem ter o máximo cuidado nos jogos que envolvam contacto físico com crianças e jovens, pois basta alguém magoar-se ou sugerir que foi tocado de forma inadequada para surgir um problema complexo.
Aplica-se a: jogos de contacto, lutas, perseguições com tocar, jogos de empurrar ou puxar, jogos com transporte de pessoas, dirigente como jogador.

[COD-4 | CITAÇÃO | Código de Conduta p.4-5] A utilização de drogas, álcool e tabaco é ativamente desencorajada e não é tolerada nas atividades. Os comentários, sugestões inadequadas ou humor inadequado podem afetar e confundir; evitar comentários sugestivos na presença de crianças e jovens.
Aplica-se a: atividades com temas de saúde, festas, jogos de verdade ou consequência, desafios com perguntas pessoais.

[COD-5 | CITAÇÃO | Código de Conduta p.5] Pernoitas: como regra geral, os adultos pernoitam em espaços separados das crianças e jovens, com áreas bem delimitadas. Se isso não for possível e se tratar de apenas um adulto, este não fica instalado com apenas uma criança ou jovem.
Aplica-se a: acampamentos, noites de campo, jogos noturnos, pernoitas em instalações.

[COD-6 | CITAÇÃO | Código de Conduta p.6] Higiene: o acesso à água e à higiene é um direito fundamental; o não acesso pode configurar mau trato psicológico e exposição constrangedora. O adulto deve ter consigo material de higiene. Dar assistência apenas com procedimentos que valorizem a autonomia da criança e a sua privacidade.
Aplica-se a: atividades longas, acampamentos, atividades com água, lama ou comida, jogos sem acesso a casa de banho.

[COD-7 | CITAÇÃO | Código de Conduta p.6] É boa prática existir dirigentes de géneros diferentes e dar à criança a possibilidade de escolher por quem quer ser ajudada.
Aplica-se a: acampamentos, saídas, atividades com troca de roupa ou higiene.

[COD-8 | CITAÇÃO | Código de Conduta p.6] Punições e comportamentos desafiadores: nenhuma forma de castigo corporal ou força física; não expor a criança ou jovem a situações embaraçosas ou de menosprezo através de observações ou ações negativas; usar com moderação, de forma justa e coerente; expectativas declaradas positivamente e acordadas.
Aplica-se a: jogos com eliminação, castigos, prendas, pontuação pública, jogos de humilhação, "penalizações" para quem perde.

[COD-9 | CITAÇÃO | Código de Conduta p.7] Tecnologias: comunicar com conhecimento de mais alguém; não fazer fotografias ou vídeos que invadam a privacidade ou sejam indecentes; as crianças não devem partilhar imagens com desconhecidos nem deixar pistas (número de casa, nome de rua, uniforme da escola).
Aplica-se a: atividades com telemóvel, fotografia, vídeo, redes sociais, jogos de pistas online, georreferenciação.

[COD-10 | CITAÇÃO | Código de Conduta p.7] O que se deve fazer: assegurar sempre um número adequado de dirigentes ou outros adultos (pelo menos 2, e mais se necessário) em todas as atividades, exceto nos casos previstos no PPJ; os rácios variam com a idade, a capacidade e a natureza da atividade; estar consciente do que é o contacto físico adequado; respeitar os limites pessoais; discutir incertezas com outros responsáveis.
Aplica-se a: todas as atividades; especialmente exterior, água, alturas, fogo, ferramentas, saídas.

[POL-1 | CITAÇÃO | Política p.1-2] Os adultos asseguram que o seu comportamento é sempre apropriado, que as atividades são desenvolvidas num ambiente de respeito mútuo e que as relações com as crianças e jovens são, a todos os níveis, adequadas. Proteger os jovens de maus tratos físicos ou psíquicos e de abusos.
Aplica-se a: todas as atividades.

[POL-2 | CITAÇÃO | Política art.10-13 p.1-2] O consumo de álcool, tabaco e substâncias ilegais não é permitido a menores nem na presença de crianças e jovens durante as atividades.
Aplica-se a: acampamentos, saídas, jantares, atividades com adultos externos.

[POL-3 | CITAÇÃO | Política art.14 p.2] A AEP não tolera comportamentos de bullying em quaisquer atividades; as atividades são desenvolvidas de forma a evitar este tipo de violência.
Aplica-se a: jogos com exclusão, escolha de equipas, eliminação, pontuação pública, jogos de verdade, jogos onde há um alvo individual.

[PPJ-1 | CITAÇÃO | PPJ 2023, rácios] Rácio ideal de adultos: Alcateia 1 adulto para 8 crianças, aconselhados 2 adultos presentes nas atividades; Tribo de Escoteiros 1 adulto por 2 patrulhas, aconselhados 2 adultos nas atividades; Tribo de Exploradores 1 adulto por divisão, aconselhados 2 disponíveis; Clã 1 adulto, aconselhados 2 disponíveis.
Aplica-se a: indicar número de adultos na mitigação sempre que a atividade tem risco físico médio ou superior.

[PPJ-2 | CITAÇÃO | PPJ 2023 art.92, 132, 181] O dirigente é responsável pela segurança dos jovens e pela qualidade do programa da atividade; a supervisão deve ser adequada às competências demonstradas pelos jovens e de acordo com a análise de risco prévia comunicada entre os envolvidos.
Aplica-se a: atividades em autonomia (patrulha, expedição, projeto), Exploradores e Clã.

[PPJ-3 | CITAÇÃO | PPJ 2023 art.50] Na Alcateia as atividades são dirigidas pelos adultos, que garantem a segurança física e emocional dos Lobitos. As decisões protegem as necessidades de todos, não só dos mais extrovertidos ou "fortes".
Aplica-se a: atividades para a Alcateia (6-10 anos).

[ORI-1 | ORIENTAÇÃO] Um bom risco psicológico nomeia a situação concreta que pode afetar uma criança (ser excluída, errar à frente do grupo, ser escolhida em último, ser vendada, medo do escuro ou de alturas, pressão competitiva, exposição de uma resposta pessoal) em vez de frases genéricas como "pode haver frustração".
[ORI-2 | ORIENTAÇÃO] Uma boa mitigação diz quem faz o quê, quando e com que regra: por exemplo, "o dirigente forma as equipas por sorteio", "quem não quiser participar pode ser árbitro ou ajudante", "dois adultos acompanham a pernoita", "jogo sem eliminação definitiva", "debriefing com perguntas sobre como cada um se sentiu". Uma mitigação genérica ("ter cuidado", "supervisionar") não mitiga nada.
[ORI-3 | ORIENTAÇÃO] A mitigação deve corresponder ao risco descrito: um risco de exclusão precisa de uma regra de inclusão; um risco de queda precisa de superfície, altura ou supervisão.
`.trim();
