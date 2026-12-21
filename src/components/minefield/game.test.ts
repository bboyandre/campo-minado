import { describe, expect, it } from '@jest/globals'
import {
  BOARD_SIZE,
  DIFFICULTIES,
  getSafeCells,
  MINE_COUNT,
  countRevealedSafeCells,
  createEmptyBoard,
  createInitialGame,
  isGameOver,
  placeMines,
  revealCell,
  toggleFlag,
  type Cell,
  type GameState,
} from './game'

// Minas fixas: linha 0 inteira (8 minas) + (1,0) e (1,1).
// (7,7) não tem minas vizinhas: revelá-la abre todas as células seguras.
const MINES: Array<[number, number]> = [
  [0, 0],
  [0, 1],
  [0, 2],
  [0, 3],
  [0, 4],
  [0, 5],
  [0, 6],
  [0, 7],
  [1, 0],
  [1, 1],
]

// Gerador que faz o sorteio de placeMines propor as posições na ordem dada.
const proposePositions = (positions: Array<[number, number]>): (() => number) => {
  const values = positions.flatMap(([row, col]) => [
    (row + 0.5) / BOARD_SIZE,
    (col + 0.5) / BOARD_SIZE,
  ])
  let index = 0
  return () => values[index++ % values.length]
}

// Jogo já iniciado, com as minas de MINES. (7,7) foi a célula do primeiro clique.
const gameWithFixedMines = (): GameState => ({
  difficulty: DIFFICULTIES.beginner,
  board: placeMines(createEmptyBoard(), 7, 7, proposePositions(MINES)),
  status: 'playing',
  flagsPlaced: 0,
})

const minePositions = (board: Cell[][]): string[] =>
  board
    .flat()
    .filter((cell) => cell.mine)
    .map((cell) => `${cell.row},${cell.col}`)

describe('regras do jogo (game.ts)', () => {
  describe('createInitialGame', () => {
    it('começa com tabuleiro 8×8 vazio, sem minas e sem bandeiras', () => {
      const game = createInitialGame()

      expect(game.board).toHaveLength(BOARD_SIZE)
      expect(game.board.every((row) => row.length === BOARD_SIZE)).toBe(true)
      expect(minePositions(game.board)).toHaveLength(0)
      expect(game.status).toBe('ready')
      expect(game.flagsPlaced).toBe(0)
    })
  })

  describe('placeMines', () => {
    it('coloca as minas nas posições sorteadas e calcula os vizinhos', () => {
      const board = placeMines(createEmptyBoard(), 7, 7, proposePositions(MINES))

      expect(minePositions(board)).toEqual(MINES.map(([row, col]) => `${row},${col}`))
      expect(board[2][0].adjacent).toBe(2)
      expect(board[1][2].adjacent).toBe(4)
      expect(board[7][7].adjacent).toBe(0)
    })

    it('nunca coloca mina na célula protegida, mesmo que o sorteio caia nela', () => {
      const board = placeMines(createEmptyBoard(), 0, 0, proposePositions([...MINES, [2, 2]]))

      expect(board[0][0].mine).toBe(false)
      expect(board[2][2].mine).toBe(true)
      expect(minePositions(board)).toHaveLength(MINE_COUNT)
    })

    it('com sorteio de verdade, sempre coloca 10 minas fora da célula protegida', () => {
      for (let attempt = 0; attempt < 100; attempt += 1) {
        const safeRow = attempt % BOARD_SIZE
        const safeCol = Math.floor(attempt / BOARD_SIZE) % BOARD_SIZE
        const board = placeMines(createEmptyBoard(), safeRow, safeCol)

        expect(minePositions(board)).toHaveLength(MINE_COUNT)
        expect(board[safeRow][safeCol].mine).toBe(false)
      }
    })

    it('mantém as bandeiras e não altera o tabuleiro recebido', () => {
      const board = createEmptyBoard()
      board[5][5].flagged = true

      const mined = placeMines(board, 7, 7, proposePositions(MINES))

      expect(mined[5][5].flagged).toBe(true)
      expect(minePositions(board)).toHaveLength(0)
    })
  })

  describe('revealCell', () => {
    it('no primeiro clique sorteia as minas e nunca perde', () => {
      for (let attempt = 0; attempt < 100; attempt += 1) {
        const row = attempt % BOARD_SIZE
        const col = Math.floor(attempt / BOARD_SIZE) % BOARD_SIZE
        const game = revealCell(createInitialGame(), row, col)

        expect(game.status).not.toBe('lost')
        expect(game.board[row][col].revealed).toBe(true)
        expect(minePositions(game.board)).toHaveLength(MINE_COUNT)
      }
    })

    it('depois do primeiro clique não sorteia as minas de novo', () => {
      const first = revealCell(createInitialGame(), 7, 7)
      const hidden = first.board.flat().find((cell) => !cell.revealed && !cell.mine)

      if (!hidden) {
        // O primeiro clique já venceu o jogo; não há segunda jogada para testar.
        expect(first.status).toBe('won')
        return
      }

      const second = revealCell(first, hidden.row, hidden.col)

      expect(minePositions(second.board)).toEqual(minePositions(first.board))
    })

    it('revela só a célula quando ela tem minas vizinhas', () => {
      const game = revealCell(gameWithFixedMines(), 2, 0)

      expect(game.board[2][0].revealed).toBe(true)
      expect(countRevealedSafeCells(game.board)).toBe(1)
      expect(game.status).toBe('playing')
    })

    it('abre a região em cascata e vence ao revelar todas as seguras', () => {
      const game = revealCell(gameWithFixedMines(), 7, 7)

      expect(countRevealedSafeCells(game.board)).toBe(BOARD_SIZE * BOARD_SIZE - MINE_COUNT)
      expect(game.status).toBe('won')
    })

    it('perde ao revelar uma mina e mostra todas as minas', () => {
      const game = revealCell(gameWithFixedMines(), 0, 0)

      expect(game.status).toBe('lost')
      expect(game.board.flat().filter((cell) => cell.mine && cell.revealed)).toHaveLength(
        MINE_COUNT,
      )
    })

    it('não altera o estado recebido', () => {
      const before = gameWithFixedMines()
      revealCell(before, 7, 7)

      expect(countRevealedSafeCells(before.board)).toBe(0)
      expect(before.status).toBe('playing')
    })

    it('ignora célula já revelada, célula com bandeira e jogo encerrado', () => {
      const revealed = revealCell(gameWithFixedMines(), 2, 0)
      expect(revealCell(revealed, 2, 0)).toBe(revealed)

      const flagged = toggleFlag(gameWithFixedMines(), 7, 7)
      expect(revealCell(flagged, 7, 7)).toBe(flagged)

      const lost = revealCell(gameWithFixedMines(), 0, 0)
      expect(revealCell(lost, 7, 7)).toBe(lost)
    })
  })

  describe('toggleFlag', () => {
    it('coloca e tira a bandeira, contando as bandeiras usadas', () => {
      const flagged = toggleFlag(createInitialGame(), 3, 3)

      expect(flagged.board[3][3].flagged).toBe(true)
      expect(flagged.flagsPlaced).toBe(1)

      const unflagged = toggleFlag(flagged, 3, 3)

      expect(unflagged.board[3][3].flagged).toBe(false)
      expect(unflagged.flagsPlaced).toBe(0)
    })

    it('não deixa usar mais bandeiras do que minas, mas deixa tirar', () => {
      let game = createInitialGame()
      for (let col = 0; col < BOARD_SIZE; col += 1) game = toggleFlag(game, 7, col)
      game = toggleFlag(game, 6, 0)
      game = toggleFlag(game, 6, 1)

      expect(game.flagsPlaced).toBe(MINE_COUNT)
      expect(toggleFlag(game, 6, 2)).toBe(game)
      expect(toggleFlag(game, 6, 1).flagsPlaced).toBe(MINE_COUNT - 1)
    })

    it('ignora célula revelada e jogo encerrado', () => {
      const revealed = revealCell(gameWithFixedMines(), 2, 0)
      expect(toggleFlag(revealed, 2, 0)).toBe(revealed)

      const lost = revealCell(gameWithFixedMines(), 0, 0)
      expect(toggleFlag(lost, 7, 7)).toBe(lost)
    })
  })

  describe('dificuldades', () => {
    it.each(Object.values(DIFFICULTIES))(
      '$label: cria o tabuleiro $rows×$cols e sorteia $mines minas fora da célula do primeiro clique',
      (difficulty) => {
        const game = createInitialGame(difficulty)
        expect(game.board).toHaveLength(difficulty.rows)
        expect(game.board.every((row) => row.length === difficulty.cols)).toBe(true)

        const started = revealCell(game, 0, 0)
        expect(started.status).not.toBe('lost')
        expect(minePositions(started.board)).toHaveLength(difficulty.mines)
        expect(getSafeCells(difficulty)).toBe(difficulty.rows * difficulty.cols - difficulty.mines)
      },
    )

    it('limita as bandeiras ao número de minas da dificuldade', () => {
      let game = createInitialGame(DIFFICULTIES.intermediate)
      for (let i = 0; i < 41; i += 1) game = toggleFlag(game, Math.floor(i / 16), i % 16)
      expect(game.flagsPlaced).toBe(40)
    })
  })

  it('isGameOver só é verdadeiro depois de vencer ou perder', () => {
    expect(isGameOver('ready')).toBe(false)
    expect(isGameOver('playing')).toBe(false)
    expect(isGameOver('won')).toBe(true)
    expect(isGameOver('lost')).toBe(true)
  })
})
