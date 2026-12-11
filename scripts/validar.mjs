// Confere se lista.txt segue as regras do CONTRIBUTING.md.
// Sem dependências: roda com o Node puro (node scripts/validar.mjs).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const CATEGORIAS = ['pix', 'boleto', 'banco', 'loja', 'entrega', 'governo', 'investimento', 'emprego', 'outro', 'teste'];
const CABECALHOS = ['Title', 'Homepage', 'License', 'Expires'];

// ||dominio.com.br^  (letras minúsculas, números, hífen; xn-- para acentos)
const REGRA = /^\|\|((?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9-]{2,})\^$/;
// ! [categoria] fonte: https://... | AAAA-MM-DD
const FONTE = /^! \[([a-z]+)\] fonte: (https:\/\/\S+) \| (\d{4}-\d{2}-\d{2})$/;

/** Lê um arquivo de domínios (um por linha, # para comentários). */
export function lerDominios(texto) {
  return texto
    .split(/\r?\n/)
    .map((l) => l.trim().toLowerCase())
    .filter((l) => l !== '' && !l.startsWith('#'));
}

/** O domínio é igual a `base` ou é um subdomínio dela? */
function dentroDe(dominio, base) {
  return dominio === base || dominio.endsWith('.' + base);
}

/**
 * Valida o texto da lista. Devolve os erros (com o número da linha) e
 * quantos sites ela tem.
 */
export function validar(texto, { protegidos = [], plataformas = [], hoje = new Date() } = {}) {
  const erros = [];
  const linhas = texto.split('\n');
  const vistos = new Map(); // domínio -> linha
  let total = 0;

  if (texto.includes('\r')) erros.push('linha 1: use quebras de linha do Linux (LF), não do Windows (CRLF)');
  for (const nome of CABECALHOS) {
    if (!linhas.some((l) => l.startsWith(`! ${nome}: `))) erros.push(`cabeçalho "! ${nome}:" está faltando`);
  }

  linhas.forEach((bruta, i) => {
    const n = i + 1;
    const linha = bruta.replace(/\r$/, '');
    if (linha === '' || linha.startsWith('!')) return;
    if (linha !== linha.trim()) return erros.push(`linha ${n}: tem espaço sobrando no começo ou no fim`);

    const regra = REGRA.exec(linha);
    if (!regra) return erros.push(`linha ${n}: "${linha}" não está no formato ||dominio.com.br^ (só letras minúsculas, sem https:// e sem /caminho)`);
    const dominio = regra[1];
    total += 1;

    const anterior = (linhas[i - 1] ?? '').replace(/\r$/, '');
    const fonte = FONTE.exec(anterior);
    if (!fonte) {
      erros.push(`linha ${n}: falta, logo acima, o comentário "! [categoria] fonte: https://... | AAAA-MM-DD"`);
    } else {
      const [, categoria, , data] = fonte;
      if (!CATEGORIAS.includes(categoria)) erros.push(`linha ${n - 1}: categoria "${categoria}" não existe (use: ${CATEGORIAS.join(', ')})`);
      const quando = new Date(data + 'T00:00:00Z');
      if (Number.isNaN(quando.getTime())) erros.push(`linha ${n - 1}: data "${data}" inválida`);
      else if (quando.getTime() > hoje.getTime() + 24 * 3600 * 1000) erros.push(`linha ${n - 1}: data "${data}" está no futuro`);
    }

    const protegido = protegidos.find((p) => dentroDe(dominio, p));
    if (protegido) erros.push(`linha ${n}: ${dominio} é (ou fica dentro de) ${protegido}, que está em protegidos.txt e não pode ser bloqueado`);
    if (plataformas.includes(dominio)) erros.push(`linha ${n}: ${dominio} é uma plataforma inteira (plataformas.txt); bloqueie só o subdomínio do golpe`);

    for (const [outro, linhaOutro] of vistos) {
      if (dominio === outro) erros.push(`linha ${n}: ${dominio} repetido (já está na linha ${linhaOutro})`);
      else if (dentroDe(dominio, outro)) erros.push(`linha ${n}: ${dominio} já é bloqueado por ${outro} (linha ${linhaOutro})`);
      else if (dentroDe(outro, dominio)) erros.push(`linha ${n}: ${dominio} cobre ${outro} (linha ${linhaOutro}); apague a linha mais específica`);
    }
    vistos.set(dominio, n);
  });

  return { erros, total };
}

// Rodando direto pelo terminal (ou pelo CI)
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ler = (arquivo) => readFileSync(new URL('../' + arquivo, import.meta.url), 'utf8');
  const { erros, total } = validar(ler('lista.txt'), {
    protegidos: lerDominios(ler('protegidos.txt')),
    plataformas: lerDominios(ler('plataformas.txt')),
  });
  if (erros.length > 0) {
    console.error(`❌ ${erros.length} problema(s) na lista:\n` + erros.map((e) => '  - ' + e).join('\n'));
    process.exit(1);
  }
  console.log(`✅ Lista ok: ${total} site(s).`);
}
