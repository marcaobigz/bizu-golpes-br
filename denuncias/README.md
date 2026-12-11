# Denúncias anônimas (sem conta no GitHub)

A maioria das pessoas não tem conta no GitHub. Por isso o Bizu manda a denúncia para este pequeno programa, que roda de graça na Cloudflare (plano Workers Free: 100 mil pedidos por dia). Ele abre a issue no lugar da pessoa, com um token de robô, e o robô de triagem faz o resto.

```
Bizu ──POST /denuncia──▶ Worker (Cloudflare) ──token──▶ issue no bizu-golpes-br ──▶ robô de triagem
```

- **Anônimo**: a issue não leva IP, nome nem nada além do domínio, do tipo de golpe, do canal e do texto que a pessoa escreveu.
- **Contra spam**: no máximo 3 denúncias por minuto por conexão; texto limitado a 1000 caracteres; menções (`@fulano`) e links viram texto comum.
- **Sem repetição**: se o site já tem uma denúncia aberta, o Worker só comenta nela.
- O token só pode mexer em issues deste repositório, e em mais nada.

## Publicar (uma vez só, uns 10 minutos)

1. **Conta na Cloudflare (grátis):** crie em <https://dash.cloudflare.com/sign-up>. Não precisa de cartão.
2. **Token do GitHub:** abra <https://github.com/settings/personal-access-tokens/new> e preencha:
   - *Token name*: `bizu-denuncias`
   - *Expiration*: o maior prazo que aparecer (anote a data: depois dela é só gerar outro e repetir o passo 3c)
   - *Repository access*: **Only select repositories** → `bizu-golpes-br`
   - *Permissions* → *Repository permissions* → **Issues: Read and write** (o resto fica como está)
   - Clique em *Generate token* e copie o token (ele só aparece uma vez).
3. **No PowerShell**, dentro da pasta `denuncias` deste repositório:
   ```
   npx.cmd wrangler login
   npx.cmd wrangler deploy
   npx.cmd wrangler secret put GITHUB_TOKEN
   ```
   a. `login` abre o navegador para autorizar.
   b. `deploy` publica e mostra o endereço, algo como `https://bizu-denuncias.SEU-NOME.workers.dev`.
   c. `secret put` pede o token: cole e aperte Enter. Ele fica guardado na Cloudflare, nunca no código.
4. **Teste:** este comando abre uma denúncia de teste (o robô vai responder "já está na lista"):
   ```
   Invoke-RestMethod -Method Post -Uri https://bizu-denuncias.SEU-NOME.workers.dev/denuncia -Body '{"endereco":"golpe-teste.invalid"}'
   ```
   Depois é só fechar a issue de teste.

O endereço do passo 3b vai no Bizu, em `SCAM_REPORT_ENDPOINT` (`src/main/shield/scam-list.ts`). Hoje ele é `https://bizu-denuncias.pressao-mundial-loggi.workers.dev/denuncia`.

## Arquivos

| Arquivo | O que é |
| --- | --- |
| `worker.mjs` | O programa que roda na Cloudflare |
| `denuncia.mjs` | Regras: o que aceita e como monta a issue (testado em `test/denuncias.test.mjs`) |
| `wrangler.toml` | Configuração (nome, repositório, limite de envios) |
