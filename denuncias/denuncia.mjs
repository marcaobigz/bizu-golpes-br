// Regras das denúncias anônimas (sem nada do Cloudflare, para dar para testar).
import { limparEndereco } from '../scripts/endereco.mjs';

// As mesmas opções do formulário do GitHub (.github/ISSUE_TEMPLATE/denunciar-golpe.yml),
// assim o robô de triagem entende as duas do mesmo jeito.
export const TIPOS = [
  'Pix falso',
  'Boleto falso ou adulterado',
  'Banco ou carteira digital falsa',
  'Loja falsa (não entrega)',
  'Entrega / "taxa dos Correios"',
  'Órgão do governo falso (CPF, multa, benefício)',
  'Investimento ou renda fácil',
  'Vaga de emprego falsa',
  'Outro',
];
export const CANAIS = ['SMS', 'WhatsApp ou Telegram', 'E-mail', 'Anúncio em rede social', 'Resultado de busca (Google, Bing...)', 'Outro'];

/** Texto livre maior que isto é cortado. */
export const MAX_DESCRICAO = 1000;

/**
 * Confere o que chegou do Bizu. Devolve { erro } ou a denúncia limpa.
 * Nada que não esteja aqui vai para a issue (nem IP, nem versão do navegador).
 */
export function lerDenuncia(dados) {
  if (typeof dados !== 'object' || dados === null) return { erro: 'Denúncia vazia.' };
  const dominio = limparEndereco(typeof dados.endereco === 'string' ? dados.endereco : '');
  if (!dominio) return { erro: 'Endereço inválido.' };
  const tipo = TIPOS.includes(dados.tipo) ? dados.tipo : 'Outro';
  const canal = CANAIS.includes(dados.canal) ? dados.canal : 'Outro';
  const descricao = typeof dados.descricao === 'string' ? limparTexto(dados.descricao) : '';
  return { dominio, tipo, canal, descricao };
}

/**
 * O texto livre vai para uma issue pública. Para ninguém usar isso contra
 * os outros: sem menções (@fulano), sem links clicáveis e sem formatação.
 */
export function limparTexto(texto) {
  if (texto.trim() === '') return '';
  return texto
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '')
    .slice(0, MAX_DESCRICAO)
    .replace(/https?:\/\//gi, 'hxxp://')
    .replace(/@/g, '@​')
    .split('\n')
    .map((linha) => '> ' + linha.replace(/^[#>*\-+|`]+/, ''))
    .join('\n')
    .trim();
}

export const semPontos = (dominio) => dominio.replace(/\./g, '[.]');
export const tituloDaIssue = (dominio) => `[golpe] ${semPontos(dominio)}`;

/** Corpo no mesmo formato do formulário do GitHub ("### Campo\n\nvalor"). */
export function corpoDaIssue({ dominio, tipo, canal, descricao }) {
  return [
    '_Denúncia anônima enviada pelo navegador Bizu (sem conta no GitHub)._',
    '',
    '### Endereço do site',
    '',
    semPontos(dominio),
    '',
    '### Tipo de golpe',
    '',
    tipo,
    '',
    '### Onde você recebeu o link?',
    '',
    canal,
    '',
    '### Como é o golpe?',
    '',
    descricao || '_No response_',
    '',
    '### Prova',
    '',
    '_No response_',
    '',
  ].join('\n');
}

/** Comentário quando o mesmo site já tem uma denúncia aberta. */
export function comentarioRepetido({ tipo, canal, descricao }) {
  return [`➕ Mais uma denúncia anônima pelo Bizu (${tipo}, recebido por ${canal}).`, '', descricao].join('\n').trim();
}
