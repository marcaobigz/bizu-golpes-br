import { test } from 'node:test';
import assert from 'node:assert/strict';
import { campo, limparEndereco, dominioRegistrado, dataDeRegistro, triar } from '../scripts/triagem.mjs';

const corpo = (endereco, extra = '') =>
  `### Endereço do site\n\n${endereco}\n\n### Tipo de golpe\n\nPix falso\n\n### Como é o golpe?\n\nPede Pix\n\n### Prova\n\n${extra || '_No response_'}\n`;
const base = {
  issueUrl: 'https://github.com/marcaobigz/bizu-golpes-br/issues/7',
  hoje: new Date('2026-12-11T12:00:00Z'),
  lista: ['ja-bloqueado.com'],
  protegidos: ['gov.br'],
  plataformas: ['vercel.app'],
  registro: null,
};

test('lê os campos do formulário', () => {
  assert.equal(campo(corpo('a[.]com'), 'Endereço do site'), 'a[.]com');
  assert.equal(campo(corpo('a[.]com'), 'Prova'), null);
  assert.equal(campo('', 'Prova'), null);
});

test('limpa o endereço escrito de vários jeitos', () => {
  assert.equal(limparEndereco('hxxps://www.Pix-Falso[.]com[.]br/pagar?x=1'), 'pix-falso.com.br');
  assert.equal(limparEndereco('loja(.)vercel(.)app'), 'loja.vercel.app');
  assert.equal(limparEndereco('https://user@site.com:8080/'), 'site.com');
  assert.equal(limparEndereco('não sei'), null);
  assert.equal(limparEndereco(null), null);
});

test('acha a parte registrada do domínio', () => {
  assert.equal(dominioRegistrado('a.b.loja.com.br'), 'loja.com.br');
  assert.equal(dominioRegistrado('x.site.br'), 'site.br');
  assert.equal(dominioRegistrado('a.loja.vercel.app'), 'vercel.app');
});

test('lê a data de registro do RDAP', () => {
  assert.equal(dataDeRegistro({ events: [{ eventAction: 'registration', eventDate: '2026-12-01T00:00:00Z' }] }).toISOString().slice(0, 10), '2026-12-01');
  assert.equal(dataDeRegistro({}), null);
});

test('denúncia nova: sugere as linhas e marca domínio novo e falta de prova', () => {
  const r = triar({ ...base, corpo: corpo('pix-falso[.]com[.]br'), registro: new Date('2026-12-01T00:00:00Z') });
  assert.equal(r.dominio, 'pix-falso.com.br');
  assert.deepEqual(r.rotulos, ['domínio novo', 'precisa de prova']);
  assert.match(r.comentario, /! \[pix\] fonte: https:\/\/github.com\/marcaobigz\/bizu-golpes-br\/issues\/7 \| 2026-12-11\n\|\|pix-falso.com.br\^/);
});

test('com prova e domínio antigo, nenhum rótulo de alerta', () => {
  const r = triar({ ...base, corpo: corpo('golpe.com', 'https://alerta.org/x'), registro: new Date('2020-01-01T00:00:00Z') });
  assert.deepEqual(r.rotulos, []);
});

test('protegido, já na lista, plataforma e endereço ruim', () => {
  assert.deepEqual(triar({ ...base, corpo: corpo('receita.gov.br', 'x') }).rotulos, ['protegido']);
  assert.deepEqual(triar({ ...base, corpo: corpo('www.ja-bloqueado.com', 'x') }).rotulos, ['já na lista']);
  assert.deepEqual(triar({ ...base, corpo: corpo('vercel.app', 'x') }).rotulos, ['precisa de ajuste']);
  const ruim = triar({ ...base, corpo: corpo('???') });
  assert.equal(ruim.dominio, null);
  assert.deepEqual(ruim.rotulos, ['precisa de ajuste']);
  assert.doesNotMatch(triar({ ...base, corpo: corpo('receita.gov.br', 'x') }).comentario, /lista\.txt/);
});

test('acha o servidor RDAP pela lista da IANA', async () => {
  const { servidorRdap } = await import('../scripts/triagem.mjs');
  const bootstrap = { services: [[['com', 'net'], ['https://rdap.verisign.com/com/v1/']], [['br'], ['http://rdap.registro.br', 'https://rdap.registro.br']]] };
  assert.equal(servidorRdap(bootstrap, 'golpe.com'), 'https://rdap.verisign.com/com/v1/');
  assert.equal(servidorRdap(bootstrap, 'loja.com.br'), 'https://rdap.registro.br/');
  assert.equal(servidorRdap(bootstrap, 'x.invalid'), null);
  assert.equal(servidorRdap({}, 'a.com'), null);
});
