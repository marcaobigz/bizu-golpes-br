import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { lerDenuncia, limparTexto, corpoDaIssue } from '../denuncias/denuncia.mjs';
import { triar } from '../scripts/triagem.mjs';
import worker from '../denuncias/worker.mjs';

test('lê a denúncia e troca opção desconhecida por "Outro"', () => {
  assert.deepEqual(lerDenuncia({ endereco: 'https://www.Pix-Falso.com.br/x', tipo: 'Pix falso', canal: 'Pombo-correio', descricao: '' }), {
    dominio: 'pix-falso.com.br', tipo: 'Pix falso', canal: 'Outro', descricao: '',
  });
  assert.ok(lerDenuncia({ endereco: '???' }).erro);
  assert.ok(lerDenuncia(null).erro);
});

test('texto livre sem menções, links clicáveis nem formatação', () => {
  const t = limparTexto('# Título\n@fulano veja https://golpe.com\n- item');
  assert.doesNotMatch(t, /@fulano|https:\/\/|^> #/m);
  assert.match(t, /hxxp:\/\/golpe\.com/);
  assert.ok(limparTexto('a'.repeat(5000)).length <= 1003);
});

test('o robô de triagem entende a issue anônima', () => {
  const corpo = corpoDaIssue({ dominio: 'pix-falso.com.br', tipo: 'Pix falso', canal: 'SMS', descricao: '> pede Pix' });
  const r = triar({ corpo, issueUrl: 'https://x/1', hoje: new Date(), lista: [], protegidos: [], plataformas: [], registro: null });
  assert.equal(r.dominio, 'pix-falso.com.br');
  assert.ok(r.rotulos.includes('precisa de prova'));
  assert.match(r.comentario, /! \[pix\]/);
});

// --- Worker, com o GitHub de mentira ---
let chamadas;
let existentes;
const fetchOriginal = globalThis.fetch;
beforeEach(() => {
  chamadas = [];
  existentes = [];
  globalThis.fetch = async (url, opcoes = {}) => {
    chamadas.push({ url: String(url), metodo: opcoes.method ?? 'GET', corpo: opcoes.body ? JSON.parse(opcoes.body) : null });
    if (String(url).includes('search/issues')) return Response.json({ items: existentes });
    return Response.json({ number: 9, html_url: 'https://github.com/x/y/issues/9' }, { status: 201 });
  };
});
afterEach(() => (globalThis.fetch = fetchOriginal));

const env = (limite = true) => ({ GITHUB_TOKEN: 't', REPO: 'marcaobigz/bizu-golpes-br', LIMITADOR: { limit: async () => ({ success: limite }) } });
const enviar = (corpo, e = env(), caminho = '/denuncia') =>
  worker.fetch(new Request('https://w.dev' + caminho, { method: 'POST', body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo) }), e);

test('abre uma issue nova', async () => {
  const r = await enviar({ endereco: 'pix-falso[.]com[.]br', tipo: 'Pix falso', canal: 'SMS', descricao: 'pede Pix' });
  assert.equal(r.status, 201);
  const criar = chamadas.find((c) => c.metodo === 'POST');
  assert.match(criar.url, /repos\/marcaobigz\/bizu-golpes-br\/issues$/);
  assert.equal(criar.corpo.title, '[golpe] pix-falso[.]com[.]br');
  assert.deepEqual(criar.corpo.labels, ['denúncia', 'anônima']);
});

test('site já denunciado: comenta na issue aberta', async () => {
  existentes = [{ number: 4, title: '[golpe] pix-falso[.]com[.]br', html_url: 'https://github.com/x/y/issues/4' }];
  const r = await enviar({ endereco: 'pix-falso.com.br' });
  assert.equal(r.status, 200);
  assert.match(chamadas.find((c) => c.metodo === 'POST').url, /issues\/4\/comments$/);
});

test('recusa lixo, excesso e caminho errado', async () => {
  assert.equal((await enviar('não é json')).status, 400);
  assert.equal((await enviar({ endereco: '???' })).status, 400);
  assert.equal((await enviar({ endereco: 'a.com', descricao: 'x'.repeat(5000) })).status, 413);
  assert.equal((await enviar({ endereco: 'a.com' }, env(false))).status, 429);
  assert.equal((await enviar({ endereco: 'a.com' }, env(), '/outra')).status, 404);
  assert.equal(chamadas.length, 0);
});
