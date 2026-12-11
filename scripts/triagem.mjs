// Robô de triagem: quando alguém abre uma denúncia, ele confere o endereço
// e comenta na issue com o que achou e com as linhas prontas para a lista.
// Quem decide se o site entra é sempre uma pessoa (no pull request).
//
// Ele NUNCA abre o site denunciado: só consulta o registro público do
// domínio (RDAP, o "WHOIS moderno"), que diz quando ele foi criado.
//
// Roda pelo GitHub Actions (.github/workflows/triagem.yml).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lerDominios } from './validar.mjs';

/** Domínio criado há menos que isto (dias) é suspeito: golpes duram pouco. */
export const DIAS_DOMINIO_NOVO = 90;

const CATEGORIA_POR_OPCAO = {
  'Pix falso': 'pix',
  'Boleto falso ou adulterado': 'boleto',
  'Banco ou carteira digital falsa': 'banco',
  'Loja falsa (não entrega)': 'loja',
  'Entrega / "taxa dos Correios"': 'entrega',
  'Órgão do governo falso (CPF, multa, benefício)': 'governo',
  'Investimento ou renda fácil': 'investimento',
  'Vaga de emprego falsa': 'emprego',
  Outro: 'outro',
};

// Terminações brasileiras com dois pedaços (loja.com.br, e não com.br).
const SEGUNDO_NIVEL_BR = new Set(['com', 'net', 'org', 'blog', 'app', 'art', 'eco', 'ind', 'inf', 'log', 'tv', 'gov', 'edu']);

/** Lê um campo do formulário da issue ("### Nome\n\nvalor"). */
export function campo(corpo, nome) {
  const partes = (corpo ?? '').split(/^### /m);
  const parte = partes.find((p) => p.startsWith(nome + '\n'));
  if (!parte) return null;
  const valor = parte.slice(nome.length).trim();
  return valor === '' || valor === '_No response_' ? null : valor;
}

/**
 * "hxxps://www.pix-falso[.]com[.]br/pagar" -> "pix-falso.com.br".
 * Devolve null se não parecer um domínio.
 */
export function limparEndereco(texto) {
  if (!texto) return null;
  let t = texto.trim().toLowerCase().split(/\s/)[0];
  t = t.replace(/\[\.\]|\(\.\)|\{\.\}|\[dot\]/g, '.').replace(/^hxxp/, 'http');
  t = t.replace(/^[a-z]+:\/\//, '').split(/[/?#]/)[0].split('@').pop().replace(/:\d+$/, '').replace(/\.$/, '');
  t = t.replace(/^www\./, '');
  return /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9-]{2,}$/.test(t) ? t : null;
}

/** Parte que se registra (sub.loja.com.br -> loja.com.br). Serve para o RDAP. */
export function dominioRegistrado(dominio) {
  const p = dominio.split('.');
  const n = p.at(-1) === 'br' && SEGUNDO_NIVEL_BR.has(p.at(-2)) ? 3 : 2;
  return p.slice(-n).join('.');
}

const dentroDe = (d, base) => d === base || d.endsWith('.' + base);

/** Data de criação do domínio na resposta do RDAP (ou null). */
export function dataDeRegistro(rdap) {
  const evento = (rdap?.events ?? []).find((e) => e.eventAction === 'registration');
  const data = evento ? new Date(evento.eventDate) : null;
  return data && !Number.isNaN(data.getTime()) ? data : null;
}

/** Os domínios que já estão na lista. */
export function dominiosDaLista(texto) {
  return texto
    .split('\n')
    .map((l) => /^\|\|(.+)\^$/.exec(l.trim())?.[1])
    .filter(Boolean);
}

/**
 * Monta o comentário e os rótulos. Lógica pura: recebe tudo pronto
 * (inclusive a data de registro já consultada) para poder ser testada.
 */
export function triar({ corpo, issueUrl, hoje, lista, protegidos, plataformas, registro }) {
  const bruto = campo(corpo, 'Endereço do site');
  const dominio = limparEndereco(bruto);
  const rotulos = [];
  const linhas = ['🤖 **Triagem automática** (quem decide é uma pessoa, no pull request)', ''];

  if (!dominio) {
    rotulos.push('precisa de ajuste');
    linhas.push(`Não consegui entender o endereço \`${(bruto ?? '').slice(0, 100)}\`. Edite a issue e escreva só o domínio, por exemplo \`site-falso[.]com[.]br\`.`);
    return { dominio: null, rotulos, comentario: linhas.join('\n') };
  }

  linhas.push(`Endereço: \`${dominio.replace(/\./g, '[.]')}\``, '');
  const protegido = protegidos.find((p) => dentroDe(dominio, p));
  const jaNaLista = lista.find((d) => dentroDe(dominio, d));

  if (protegido) {
    rotulos.push('protegido');
    linhas.push(`⛔ Este endereço fica dentro de \`${protegido}\`, que está em \`protegidos.txt\` e **não pode ser bloqueado**. Se o golpe estiver hospedado lá, avise a empresa pelo canal oficial dela.`);
  } else if (jaNaLista) {
    rotulos.push('já na lista');
    linhas.push(`✅ Este site **já é bloqueado** pela regra \`||${jaNaLista}^\`. Obrigado mesmo assim!`);
  } else if (plataformas.includes(dominio)) {
    rotulos.push('precisa de ajuste');
    linhas.push(`⚠️ \`${dominio}\` é uma plataforma inteira (\`plataformas.txt\`). Precisamos do endereço completo do golpe, como \`loja-falsa.${dominio}\`.`);
  }

  if (registro) {
    const dias = Math.floor((hoje - registro) / 86_400_000);
    if (dias < DIAS_DOMINIO_NOVO) rotulos.push('domínio novo');
    linhas.push(`📅 Domínio \`${dominioRegistrado(dominio)}\` registrado em ${registro.toISOString().slice(0, 10)} (há ${dias} dias)${dias < DIAS_DOMINIO_NOVO ? ': **muito novo**, sinal comum de golpe' : ''}.`);
  } else {
    linhas.push(`📅 Não achei a data de registro de \`${dominioRegistrado(dominio)}\` (o domínio pode já ter saído do ar).`);
  }

  const prova = campo(corpo, 'Prova');
  if (!prova) {
    rotulos.push('precisa de prova');
    linhas.push('', '🔎 Falta prova. Alguém pode confirmar nos comentários? Vale alerta oficial, reportagem, análise do urlscan.io ou um print sem dados pessoais.');
  }

  if (!protegido && !jaNaLista && !plataformas.includes(dominio)) {
    const categoria = CATEGORIA_POR_OPCAO[campo(corpo, 'Tipo de golpe')] ?? 'outro';
    linhas.push(
      '',
      'Se a denúncia for confirmada, estas são as linhas para o fim de `lista.txt`:',
      '',
      '```',
      `! [${categoria}] fonte: ${issueUrl} | ${hoje.toISOString().slice(0, 10)}`,
      `||${dominio}^`,
      '```',
    );
  }
  return { dominio, rotulos, comentario: linhas.join('\n') };
}

// --- Rodando no GitHub Actions ----------------------------------------------

async function consultarRegistro(dominio) {
  try {
    const resposta = await fetch(`https://rdap.org/domain/${dominioRegistrado(dominio)}`, {
      headers: { accept: 'application/rdap+json' },
      signal: AbortSignal.timeout(15_000),
    });
    return resposta.ok ? dataDeRegistro(await resposta.json()) : null;
  } catch {
    return null;
  }
}

async function github(caminho, corpo) {
  const resposta = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/${caminho}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json' },
    body: JSON.stringify(corpo),
  });
  if (!resposta.ok) throw new Error(`GitHub ${caminho}: HTTP ${resposta.status}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ler = (arquivo) => readFileSync(new URL('../' + arquivo, import.meta.url), 'utf8');
  const { issue } = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const dominio = limparEndereco(campo(issue.body, 'Endereço do site'));
  const resultado = triar({
    corpo: issue.body,
    issueUrl: issue.html_url,
    hoje: new Date(),
    lista: dominiosDaLista(ler('lista.txt')),
    protegidos: lerDominios(ler('protegidos.txt')),
    plataformas: lerDominios(ler('plataformas.txt')),
    registro: dominio ? await consultarRegistro(dominio) : null,
  });
  console.log(resultado.comentario);
  await github(`issues/${issue.number}/comments`, { body: resultado.comentario });
  if (resultado.rotulos.length > 0) await github(`issues/${issue.number}/labels`, { labels: resultado.rotulos });
}
