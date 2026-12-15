# NEON//BREAK

Um jogo de navegador inspirado em Arkanoid/Breakout, feito em HTML, CSS e JavaScript puro.

## Como jogar

- **Setas esquerda/direita** ou **A/D** para mover a raquete.
- **Mouse** para posicionar a raquete.
- **Toque e arraste** na tela para jogar no celular ou tablet.
- **Espaço**, **Enter** ou toque na área do jogo para lançar a bola.
- **P** ou **Esc** para pausar.

Quebre todos os blocos para avançar de fase. Algumas fileiras das fases seguintes resistem a mais de uma batida. Você começa com três vidas. O recorde fica salvo no navegador.

## Publicação

A cada atualização na branch `main`, o GitHub Actions copia os arquivos do jogo para a branch `gh-pages`.

Para ativar o site uma única vez:
1. Abra **Settings → Pages** no repositório.
2. Em **Build and deployment**, selecione **Deploy from a branch**.
3. Escolha a branch `gh-pages` e a pasta `/ (root)`, depois salve.

Depois disso, cada novo commit na `main` será publicado automaticamente.

Jogue em: https://habacuquelima.github.io/neon-break/
