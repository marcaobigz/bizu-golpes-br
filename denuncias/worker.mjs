// Receptor de denúncias anônimas do Bizu (Cloudflare Worker, plano grátis).
//
// O Bizu manda POST /denuncia com { endereco, tipo, canal, descricao }.
// O Worker confere, limita a 3 denúncias por minuto por conexão e abre uma
// issue no bizu-golpes-br (ou comenta na que já existe para o mesmo site).
// Lá, o robô de triagem faz o resto. Nada é guardado aqui: nem IP, nem dados.
//
// Configuração: veja denuncias/README.md.
import { lerDenuncia, tituloDaIssue, corpoDaIssue, comentarioRepetido } from './denuncia.mjs';

const MAX_BYTES = 4096;

const resposta = (status, mensagem, extra = {}) =>
  new Response(JSON.stringify({ ok: status < 300, mensagem, ...extra }), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });

async function github(env, caminho, opcoes = {}) {
  const r = await fetch(`https://api.github.com/${caminho}`, {
    ...opcoes,
    headers: {
      authorization: `Bearer ${env.GITHUB_TOKEN}`,
      accept: 'application/vnd.github+json',
      'user-agent': 'bizu-denuncias',
      ...(opcoes.body ? { 'content-type': 'application/json' } : {}),
    },
  });
  if (!r.ok) throw new Error(`GitHub ${caminho.split('?')[0]}: HTTP ${r.status}`);
  return r.json();
}

/** Procura uma denúncia aberta com o mesmo título. */
async function issueAberta(env, titulo) {
  const q = encodeURIComponent(`repo:${env.REPO} is:issue is:open in:title "${titulo}"`);
  const { items = [] } = await github(env, `search/issues?q=${q}&per_page=10`);
  return items.find((i) => i.title === titulo) ?? null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/denuncia') return resposta(404, 'Nada aqui. Este endereço só recebe denúncias do Bizu.');
    if (request.method !== 'POST') return resposta(405, 'Use POST.');

    // Limite por conexão: evita que alguém encha o repositório de lixo.
    const ip = request.headers.get('cf-connecting-ip') ?? 'sem-ip';
    if (env.LIMITADOR) {
      const { success } = await env.LIMITADOR.limit({ key: ip });
      if (!success) return resposta(429, 'Muitas denúncias seguidas. Espere um minuto e tente de novo.');
    }

    const texto = await request.text();
    if (texto.length > MAX_BYTES) return resposta(413, 'Denúncia grande demais.');
    let dados;
    try {
      dados = JSON.parse(texto);
    } catch {
      return resposta(400, 'Denúncia em formato inválido.');
    }
    const denuncia = lerDenuncia(dados);
    if (denuncia.erro) return resposta(400, denuncia.erro);

    try {
      const titulo = tituloDaIssue(denuncia.dominio);
      const existente = await issueAberta(env, titulo);
      if (existente) {
        await github(env, `repos/${env.REPO}/issues/${existente.number}/comments`, {
          method: 'POST',
          body: JSON.stringify({ body: comentarioRepetido(denuncia) }),
        });
        return resposta(200, 'Obrigado! Este site já tinha sido denunciado; somamos a sua denúncia.', { issue: existente.html_url });
      }
      const issue = await github(env, `repos/${env.REPO}/issues`, {
        method: 'POST',
        body: JSON.stringify({ title: titulo, body: corpoDaIssue(denuncia), labels: ['denúncia', 'anônima'] }),
      });
      return resposta(201, 'Obrigado! A denúncia foi recebida e vai ser conferida.', { issue: issue.html_url });
    } catch (erro) {
      console.error(String(erro));
      return resposta(502, 'Não foi possível registrar agora. Tente de novo mais tarde.');
    }
  },
};
