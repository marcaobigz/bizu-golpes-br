import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validar, lerDominios } from '../scripts/validar.mjs';

const CABECALHO = '! Title: x\n! Homepage: x\n! License: x\n! Expires: 1 day\n';
const FONTE = '! [pix] fonte: https://exemplo.org/alerta | 2026-12-01';
const hoje = new Date('2026-12-11T12:00:00Z');
const checar = (corpo, extra = {}) => validar(CABECALHO + corpo, { hoje, ...extra });

test('aceita uma entrada correta', () => {
  const { erros, total } = checar(`${FONTE}\n||pix-falso.com.br^\n`);
  assert.deepEqual(erros, []);
  assert.equal(total, 1);
});

test('exige a fonte logo acima', () => {
  const { erros } = checar('||pix-falso.com.br^\n');
  assert.match(erros[0], /falta, logo acima/);
});

test('recusa formato errado', () => {
  for (const ruim of ['https://pix-falso.com.br', '||Pix-Falso.com.br^', '||pix-falso.com.br/pagar^', 'pix-falso.com.br']) {
    assert.match(checar(`${FONTE}\n${ruim}\n`).erros[0], /formato/, ruim);
  }
});

test('recusa categoria inexistente e data no futuro', () => {
  assert.match(checar('! [cripto] fonte: https://a.org | 2026-12-01\n||a-b.com^\n').erros[0], /categoria/);
  assert.match(checar('! [pix] fonte: https://a.org | 2027-01-01\n||a-b.com^\n').erros[0], /futuro/);
});

test('nunca bloqueia site protegido nem os subdomínios dele', () => {
  const protegidos = ['gov.br'];
  assert.match(checar(`${FONTE}\n||gov.br^\n`, { protegidos }).erros[0], /protegidos/);
  assert.match(checar(`${FONTE}\n||receita.gov.br^\n`, { protegidos }).erros[0], /protegidos/);
  // Parecido não é igual: "gov-br.com" pode ser golpe.
  assert.deepEqual(checar(`${FONTE}\n||gov-br.com^\n`, { protegidos }).erros, []);
});

test('plataforma inteira não, subdomínio sim', () => {
  const plataformas = ['vercel.app'];
  assert.match(checar(`${FONTE}\n||vercel.app^\n`, { plataformas }).erros[0], /plataforma/);
  assert.deepEqual(checar(`${FONTE}\n||loja-falsa.vercel.app^\n`, { plataformas }).erros, []);
});

test('acha repetidos e domínios já cobertos', () => {
  assert.match(checar(`${FONTE}\n||a-b.com^\n${FONTE}\n||a-b.com^\n`).erros[0], /repetido/);
  assert.match(checar(`${FONTE}\n||a-b.com^\n${FONTE}\n||x.a-b.com^\n`).erros[0], /já é bloqueado/);
});

test('reclama de cabeçalho faltando e de CRLF', () => {
  assert.match(validar('||a.com^\n', { hoje }).erros[0], /CRLF|cabeçalho/);
  assert.ok(validar(CABECALHO.replace(/\n/g, '\r\n'), { hoje }).erros.some((e) => /CRLF/.test(e)));
});

test('lê arquivos de domínios ignorando comentários', () => {
  assert.deepEqual(lerDominios('# oi\n\nGov.br\n  bb.com.br \n'), ['gov.br', 'bb.com.br']);
});
