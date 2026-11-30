# BROOKLYN OS

Site de aquecimento da BROOKLYN, o rolê de Trap, Rap e Funk que faltava em Tapejara (RS). O site imita um computador dos anos 2000: área de trabalho, janelas, menu Iniciar, um Messenger que chama o visitante pro grupo de espera no WhatsApp, música 8-bit de fundo e uma pasta de jogos (BeatMaker, Cobrinha do Rolê e Segura o Flash).

Visual feito com o design system da BROOKLYN: azul elétrico `#0003FF`, preto `#181818`, branco, Anton nos títulos e DM Sans no texto.

## Arquivos

- `index.html` — a página, com o estilo.
- `app.js` — o comportamento das janelas, a música e os jogos.
- `*.png` — logos da marca e fotos dos fundadores.

É um site estático: não tem servidor, banco de dados, login nem formulário. Todo o som é gerado no navegador.

## Rodar no computador

```
python -m http.server 8765
```

Depois abre http://localhost:8765.

## Segurança

- Content Security Policy no `index.html`: só roda o script do próprio site, só carrega fontes do Google Fonts e imagens do próprio site, e bloqueia qualquer conexão externa, iframe e envio de formulário.
- Nenhum script é montado a partir de texto digitado pelo visitante.
- Links externos abrem com `rel="noopener noreferrer"`.
- O que o site guarda no navegador (beat do BeatMaker e recordes dos jogos) é validado antes de ser usado.
- Ao hospedar, sirva por HTTPS. Se o provedor permitir cabeçalhos, adicione `X-Frame-Options: DENY` e o mesmo `Content-Security-Policy` como cabeçalho com `frame-ancestors 'none'`.
