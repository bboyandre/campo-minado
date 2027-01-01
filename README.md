# Campo Minado

Jogo de Campo Minado para o navegador, feito com React 19, TypeScript e Vite.

**[Jogar agora](https://campo-minado-jet-six.vercel.app/)**

![Partida no nível Iniciante, do primeiro clique até a vitória](docs/demo.gif)

## Como jogar

- Três dificuldades, escolhidas no seletor: Iniciante (8×8, 10 minas), Intermediário (16×16, 40 minas) e Especialista (30×16, 99 minas). Trocar a dificuldade começa um novo jogo.
- O cronômetro começa no primeiro clique e para quando o jogo termina.
- **Clique esquerdo** revela uma célula. O número mostra quantas minas existem nas 8 células vizinhas. Células sem minas vizinhas revelam a região ao redor automaticamente.
- **Clique direito** coloca ou remove uma bandeira (🚩). Células com bandeira não podem ser reveladas.
- As minas só são sorteadas depois do primeiro clique, e nunca na célula clicada: o primeiro clique nunca perde.
- Você vence ao revelar todas as células sem mina. Se revelar uma mina (💣), perde.
- O botão de reinício gera um novo tabuleiro.

### Teclado

Use Tab para entrar no tabuleiro e, dentro dele:

| Tecla            | O que faz                     |
| ---------------- | ----------------------------- |
| Setas            | Movem o foco entre as células |
| `Home` / `End`   | Vão ao início / fim da linha  |
| `Enter`/`Espaço` | Revelam a célula              |
| `F`              | Coloca ou remove uma bandeira |

## Requisitos

- Node.js 24 (versão fixada em `.nvmrc`). Com o nvm, rode `nvm use`.

## Instalação e execução

```bash
npm install
npm run dev
```

O Vite mostra no terminal o endereço do servidor local.

## Scripts

| Comando                 | O que faz                                             |
| ----------------------- | ----------------------------------------------------- |
| `npm run dev`           | Servidor de desenvolvimento com HMR                   |
| `npm run build`         | Build de produção em `dist/`                          |
| `npm run preview`       | Serve o build de produção localmente                  |
| `npm test`              | Roda os testes com Jest (em série)                    |
| `npm run test:parallel` | Roda os testes em paralelo                            |
| `npm run coverage`      | Testes com relatório de cobertura em `coverage-jest/` |
| `npm run lint`          | ESLint                                                |
| `npx tsc --noEmit`      | Checagem de tipos (o build do Vite não checa tipos)   |

A cobertura mínima exigida em `src/components/minefield/` é de 80%.

## Estrutura

```
src/
├── App.tsx
├── main.tsx
├── components/
│   ├── header/       # cabeçalho
│   ├── footer/       # rodapé
│   ├── minefield/
│   │   ├── game.ts             # regras do jogo, sem React (minas, revelação, bandeiras, vitória/derrota)
│   │   ├── game.test.ts        # testes das regras
│   │   ├── minefield.tsx       # parte visual: desenha o tabuleiro e repassa os cliques para game.ts
│   │   └── minefield.test.tsx  # testes do componente na tela
│   └── modal/        # modal de vitória/derrota
└── test/             # mocks usados pelo Jest
```

## Testes

Os testes ficam ao lado do código (`*.test.ts` e `*.test.tsx`) e usam Jest 29 com `babel-jest` e `jsdom`.

- `game.test.ts` testa as regras direto, sem tela. `placeMines` recebe o gerador aleatório como parâmetro, então os testes escolhem onde as minas caem.
- `minefield.test.tsx` testa o componente na tela. Nele, `Math.random` é mockado para posicionar as minas em lugares conhecidos.
