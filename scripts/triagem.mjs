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
import { campo, limparEndereco, dominioRegistrado } from './endereco.mjs';
import { sentinela } from './sentinela.mjs';

export { campo, limparEndereco, dominioRegistrado };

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

const dentroDe = (d, base) => d === base || d.endsWith('.' + base);

/** Data de criação do domínio na resposta do RDAP (ou null). */
export function dataDeRegistro(rdap) {
  const evento = (rdap?.events ?? []).find((e) => e.eventAction === 'registration');
  const data = evento ? new Date(evento.eventDate) : null;
  return data && !Number.isNaN(data.getTime()) ? data : null;
}

/**
 * Endereço do servidor RDAP de um domínio, pela lista da IANA
 * (https://data.iana.org/rdap/dns.json). Ex.: "loja.com.br" -> "https://rdap.registro.br/".
 */
export function servidorRdap(bootstrap, dominio) {
  const tld = dominio.split('.').at(-1);
  const servico = (bootstrap?.services ?? []).find(([tlds]) => Array.isArray(tlds) && tlds.includes(tld));
  const url = servico?.[1]?.find((u) => u.startsWith('https://')) ?? servico?.[1]?.[0];
  return url ? (url.endsWith('/') ? url : url + '/') : null;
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

/**
 * Consulta a data de criação do domínio direto no servidor RDAP oficial da
 * terminação (.com, .br...), achado na lista pública da IANA. Antes usávamos
 * o rdap.org (um intermediário), que não devolveu a data na primeira denúncia
 * real; agora há menos uma peça no caminho e os erros aparecem no log.
 */
async function consultarRegistro(dominio) {
  const nome = dominioRegistrado(dominio);
  try {
    const iana = await fetch('https://data.iana.org/rdap/dns.json', { signal: AbortSignal.timeout(15_000) });
    const base = servidorRdap(await iana.json(), nome);
    if (!base) return console.log(`RDAP: sem servidor para ${nome}`), null;
    const resposta = await fetch(`${base}domain/${nome}`, {
      headers: { accept: 'application/rdap+json', 'user-agent': 'bizu-golpes-br-triagem' },
      signal: AbortSignal.timeout(15_000),
    });
    if (!resposta.ok) return console.log(`RDAP ${base}: HTTP ${resposta.status}`), null;
    return dataDeRegistro(await resposta.json());
  } catch (erro) {
    console.log('RDAP:', String(erro));
    return null;
  }
}

async function lerIssue(numero) {
  if (!/^\d+$/.test(String(numero ?? ''))) throw new Error('Informe o número da issue.');
  const resposta = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/issues/${numero}`, {
    headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json' },
  });
  if (!resposta.ok) throw new Error(`GitHub issue ${numero}: HTTP ${resposta.status}`);
  return resposta.json();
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
  const evento = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  // Rodando à mão (aba Actions → "Run workflow"), com o número da issue.
  const issue = evento.issue ?? (await lerIssue(evento.inputs?.issue));
  const dominio = limparEndereco(campo(issue.body, 'Endereço do site'));
  const hoje = new Date();
  const protegidos = lerDominios(ler('protegidos.txt'));
  const registro = dominio ? await consultarRegistro(dominio) : null;
  const resultado = triar({
    corpo: issue.body,
    issueUrl: issue.html_url,
    hoje,
    lista: dominiosDaLista(ler('lista.txt')),
    protegidos,
    plataformas: lerDominios(ler('plataformas.txt')),
    registro,
  });

  // Sentinela: só para denúncias que ainda precisam de decisão.
  const decidido = ['protegido', 'já na lista', 'precisa de ajuste'].some((r) => resultado.rotulos.includes(r));
  if (dominio && !decidido) {
    const parecer = await sentinela({
      dominio,
      registro,
      hoje,
      tipo: campo(issue.body, 'Tipo de golpe'),
      canal: campo(issue.body, 'Onde você recebeu o link?'),
      relato: campo(issue.body, 'Como é o golpe?'),
      protegidos,
      chave: process.env.GEMINI_API_KEY,
      modelo: process.env.GEMINI_MODEL || undefined,
      tokenGitHub: process.env.GITHUB_TOKEN,
      modeloGitHub: process.env.GITHUB_MODELS_MODEL,
    });
    resultado.comentario += '\n\n---\n\n' + parecer.texto;
    if (parecer.rotulo) resultado.rotulos.push(parecer.rotulo);
  }
  console.log(resultado.comentario);
  await github(`issues/${issue.number}/comments`, { body: resultado.comentario });
  if (resultado.rotulos.length > 0) await github(`issues/${issue.number}/labels`, { labels: resultado.rotulos });
}
