// Funções para ler e limpar endereços denunciados.
// Sem nada do Node: o robô de triagem (GitHub Actions) e o receptor de
// denúncias anônimas (Cloudflare Worker) usam as mesmas regras.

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

