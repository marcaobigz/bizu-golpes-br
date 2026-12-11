# Bizu Golpes BR 🇧🇷🛡

Lista **feita por brasileiros, para brasileiros**, de sites falsos que aplicam golpes: Pix falso, boleto adulterado, banco de mentira, loja que não entrega, "taxa dos Correios", "regularize seu CPF" e por aí vai.

- Funciona no **[Bizu](https://github.com/marcaobigz/bizu-browser)**, que mostra um aviso antes de abrir o site.
- Funciona no **uBlock Origin** e em outros bloqueadores que leem listas no formato do EasyList.
- É **domínio público** (CC0): qualquer projeto pode usar.

## Como usar

**No Bizu:** já vem ligada. Não precisa fazer nada.

**No uBlock Origin:** abra o painel → ⚙️ *Listas de filtros* → *Importar* (lá embaixo) → cole o endereço abaixo → *Aplicar*.

```
https://raw.githubusercontent.com/marcaobigz/bizu-golpes-br/main/lista.txt
```

Para ver se está funcionando, abra `golpe-teste.invalid`. É um endereço de teste que nunca existe na internet: o bloqueador deve mostrar o aviso.

## Achou um golpe? Denuncie

1. No Bizu, abra o site e clique em **Denunciar golpe** (no painel, seção Escudo). Ou abra uma issue com o modelo **[🚨 Denunciar site de golpe](../../issues/new/choose)**.
2. Não precisa saber programar nem ter conta no GitHub. Confira o endereço e conte onde recebeu (SMS, WhatsApp, anúncio...).
3. Um robô confere o endereço na hora, o Sentinela (uma IA) dá uma segunda opinião e uma pessoa confere a prova. Confirmado, o site entra na lista.

> ⚠️ **Não entre no site para "testar"** e nunca digite seus dados nele. Se você já caiu no golpe, fale **agora** com o seu banco e registre um boletim de ocorrência.

Quer ajudar mais? Veja o **[CONTRIBUTING.md](CONTRIBUTING.md)**: lá explica como colocar um site na lista com um pull request (dá para fazer tudo pelo site do GitHub, sem instalar nada).

## Site legítimo bloqueado por engano?

Abra uma issue com o modelo **[✅ Site bloqueado por engano](../../issues/new/choose)**. Pedidos de remoção têm prioridade sobre qualquer outra coisa.

## Regras em uma frase

**Só entra site com prova que qualquer pessoa pode conferir.** Na dúvida, fica de fora: bloquear um site honesto por engano prejudica quem não tem culpa.

## Arquivos

| Arquivo | O que é |
| --- | --- |
| `lista.txt` | A lista em si (formato uBlock Origin / EasyList) |
| `protegidos.txt` | Sites que a lista nunca pode bloquear (bancos, governo...) |
| `plataformas.txt` | Hospedagens em que só se bloqueia o subdomínio do golpe |
| `scripts/validar.mjs` | Confere a lista; roda sozinho em todo pull request |
| `scripts/triagem.mjs` | Robô que comenta em cada denúncia nova |
| `scripts/sentinela.mjs` | Sentinela: segunda opinião de uma IA sobre a denúncia (só recomendação) |
| `denuncias/` | Recebe denúncias do Bizu de quem não tem conta no GitHub |

## Licença

[CC0 1.0](LICENSE): domínio público. Mantida pela BigZ Studio e pelos contribuidores.
