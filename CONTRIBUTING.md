# Como contribuir

Obrigado por ajudar a proteger as pessoas! Há três jeitos de ajudar, do mais fácil ao mais trabalhoso:

1. **Denunciar** um site: abra uma issue com o modelo "🚨 Denunciar site de golpe".
2. **Conferir** denúncias: comente nas issues abertas com o que você encontrou (a prova bate? o site ainda está no ar?).
3. **Colocar o site na lista** com um pull request (explicado abaixo).

## Como uma denúncia vira bloqueio

1. Alguém abre a issue "🚨 Denunciar site de golpe" pelo GitHub, ou denuncia pelo botão **Denunciar golpe** do Bizu, **sem precisar de conta** (a denúncia chega como issue com o rótulo `anônima`; veja [denuncias/](denuncias/README.md)).
2. Em poucos segundos, o **robô de triagem** comenta: limpa o endereço, diz se ele já está na lista ou é protegido, mostra a data em que o domínio foi registrado (domínio com menos de 90 dias ganha o rótulo `domínio novo`) e já escreve as duas linhas prontas para a lista. Ele **nunca abre o site** denunciado.
3. No mesmo comentário, o **Sentinela** dá uma segunda opinião: uma IA (Gemini ou, se ele estiver ocupado, GitHub Models; os dois grátis) olha as pistas (idade do domínio, se o nome imita uma marca, o que a página pede: senha, cartão, CPF, Pix) e diz se parece golpe, com a confiança e os motivos. É **só uma recomendação**: ela pode errar e nunca põe um site na lista sozinha.
4. Uma pessoa confere a prova (ou outra pessoa confirma nos comentários).
5. Com a prova ok, alguém abre o pull request com as linhas que o robô sugeriu. O validador confere e um mantenedor mescla.

Rótulos do robô: `anônima`, `domínio novo`, `sentinela: golpe`, `sentinela: suspeito`, `sentinela: parece legítimo`, `sentinela: inconclusivo`, `precisa de prova`, `já na lista`, `protegido`, `precisa de ajuste`.

## O que entra na lista

Um site entra quando **as três coisas** são verdade:

1. **Engana de propósito**: finge ser outra empresa ou órgão, cobra por algo que não entrega, pede dados de cartão ou senha, gera Pix ou boleto para golpista.
2. **Tem prova pública**: um link que qualquer pessoa pode abrir e conferir. Vale:
   - alerta oficial (banco, empresa imitada, Procon, polícia, órgão do governo);
   - reportagem de um veículo de imprensa;
   - análise pública no [urlscan.io](https://urlscan.io) mostrando a página falsa;
   - a própria issue de denúncia, com print (sem dados pessoais) e a explicação do golpe, **depois** que outra pessoa confirmar nos comentários.
3. **É o endereço do golpe**, não um site grande onde o golpe foi publicado. Exemplo: um anúncio falso no Instagram não faz o `instagram.com` entrar.

## O que NÃO entra

- Sites de que você não gosta, que são ruins, caros ou que deram problema numa compra sem indício de fraude. Isso é caso para Procon / Reclame Aqui.
- Sites com conteúdo adulto, de apostas ou de política só por causa do assunto.
- Endereço "inventado" ou "que poderia ser golpe": só entra o que já foi visto aplicando golpe.
- Qualquer site de `protegidos.txt` (bancos, governo, grandes lojas) ou uma plataforma inteira de `plataformas.txt`.

## Formato de cada entrada

No fim de `lista.txt`, adicione **duas linhas**:

```
! [categoria] fonte: https://link-da-prova | AAAA-MM-DD
||dominio-do-golpe.com.br^
```

- **categoria**: `pix`, `boleto`, `banco`, `loja`, `entrega`, `governo`, `investimento`, `emprego` ou `outro`.
- **fonte**: o link da prova (pode ser a issue de denúncia).
- **data**: o dia em que o golpe foi visto.
- **domínio**: só o endereço, em minúsculas, sem `https://`, sem `www.` e sem `/caminho`. A regra `||site.com^` já pega `www.site.com` e qualquer outro subdomínio.
- Site em hospedagem compartilhada (`vercel.app`, `github.io`...): use o subdomínio inteiro, por exemplo `||loja-falsa.vercel.app^`.

## Fazendo o pull request pelo site do GitHub (sem instalar nada)

1. Abra o arquivo `lista.txt` e clique no lápis ✏️ (*Edit this file*). O GitHub cria uma cópia sua (fork) sozinho.
2. Cole as duas linhas no fim do arquivo.
3. Clique em *Commit changes...* → *Propose changes* → *Create pull request*.
4. No texto do pull request, escreva `Fecha #número-da-issue`.

O robô de validação roda em poucos segundos. Se ele reclamar, a mensagem diz a linha e o que corrigir.

## Pelo computador (opcional)

Precisa do [Node.js](https://nodejs.org) 20 ou mais novo:

```
npm run validar   # confere a lista
npm test          # testa o validador
```

## Remoção (site bloqueado por engano)

Pedidos de remoção têm prioridade. Se o site mudou de dono ou foi bloqueado por erro, abra a issue "✅ Site bloqueado por engano". Se ficar claro que foi engano, a linha sai da lista no mesmo dia.

## Segurança de quem denuncia

- Não publique prints com seu nome, CPF, telefone, e-mail ou dados de cartão. Cubra antes de enviar.
- Não entre no site do golpe para "testar" e nunca digite dados nele.
- Se você caiu no golpe, fale primeiro com o seu banco e registre um boletim de ocorrência.

## Convivência

Seja gentil. Muita gente que chega aqui acabou de perder dinheiro ou está com medo. Comentários ofensivos são apagados.
