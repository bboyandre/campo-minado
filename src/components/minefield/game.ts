// Regras do Campo Minado, sem nada de React ou de tela.
// Todas as funções que mudam o jogo recebem o estado atual e devolvem um estado
// novo, sem alterar o que receberam.

export type DifficultyId = 'beginner' | 'intermediate' | 'expert'

export type Difficulty = {
  id: DifficultyId
  label: string
  rows: number
  cols: number
  mines: number
}

export const DIFFICULTIES: Record<DifficultyId, Difficulty> = {
  beginner: { id: 'beginner', label: 'Iniciante', rows: 8, cols: 8, mines: 10 },
  intermediate: { id: 'intermediate', label: 'Intermediário', rows: 16, cols: 16, mines: 40 },
  expert: { id: 'expert', label: 'Especialista', rows: 16, cols: 30, mines: 99 },
}

export const DEFAULT_DIFFICULTY = DIFFICULTIES.beginner

// Medidas do nível padrão (Iniciante).
export const BOARD_SIZE = DEFAULT_DIFFICULTY.rows
export const MINE_COUNT = DEFAULT_DIFFICULTY.mines

export const getSafeCells = (difficulty: Difficulty): number =>
  difficulty.rows * difficulty.cols - difficulty.mines
export const SAFE_CELLS = getSafeCells(DEFAULT_DIFFICULTY)

const NEIGHBOR_OFFSETS = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
] as const

export type Cell = {
  row: number
  col: number
  mine: boolean
  revealed: boolean
  flagged: boolean
  adjacent: number
}

export type GameStatus = 'ready' | 'playing' | 'won' | 'lost'

export type GameState = {
  difficulty: Difficulty
  board: Cell[][]
  status: GameStatus
  flagsPlaced: number
}

export const createEmptyBoard = (difficulty: Difficulty = DEFAULT_DIFFICULTY): Cell[][] =>
  Array.from({ length: difficulty.rows }, (_, row) =>
    Array.from({ length: difficulty.cols }, (_, col) => ({
      row,
      col,
      mine: false,
      revealed: false,
      flagged: false,
      adjacent: 0,
    })),
  )

export const createInitialGame = (difficulty: Difficulty = DEFAULT_DIFFICULTY): GameState => ({
  difficulty,
  board: createEmptyBoard(difficulty),
  status: 'ready',
  flagsPlaced: 0,
})

const cloneBoard = (board: Cell[][]): Cell[][] =>
  board.map((row) => row.map((cell) => ({ ...cell })))

const isInsideBoard = (board: Cell[][], row: number, col: number): boolean =>
  row >= 0 && row < board.length && col >= 0 && col < board[0].length

export const countAdjacentMines = (board: Cell[][], row: number, col: number): number => {
  let count = 0

  for (const [rowOffset, colOffset] of NEIGHBOR_OFFSETS) {
    const nextRow = row + rowOffset
    const nextCol = col + colOffset

    if (isInsideBoard(board, nextRow, nextCol) && board[nextRow][nextCol].mine) {
      count += 1
    }
  }

  return count
}

// Sorteia as minas no primeiro clique, nunca na célula clicada, para o jogador
// não perder logo na primeira jogada. Bandeiras já colocadas são mantidas.
// `random` existe para os testes poderem escolher onde as minas caem.
export const placeMines = (
  currentBoard: Cell[][],
  safeRow: number,
  safeCol: number,
  random: () => number = Math.random,
  mines: number = MINE_COUNT,
): Cell[][] => {
  const board = cloneBoard(currentBoard)
  let minesPlaced = 0

  const rows = board.length
  const cols = board[0].length

  while (minesPlaced < mines) {
    const row = Math.floor(random() * rows)
    const col = Math.floor(random() * cols)
    const isSafeCell = row === safeRow && col === safeCol

    if (!isSafeCell && !board[row][col].mine) {
      board[row][col].mine = true
      minesPlaced += 1
    }
  }

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if (!board[row][col].mine) {
        board[row][col].adjacent = countAdjacentMines(board, row, col)
      }
    }
  }

  return board
}

// Revela a célula e, se ela não tiver minas vizinhas, abre a região ao redor.
// Altera o tabuleiro recebido: use só em uma cópia.
const revealConnectedCells = (board: Cell[][], row: number, col: number): void => {
  const queue: Array<[number, number]> = [[row, col]]
  const visited = new Set<string>()

  while (queue.length > 0) {
    const [currentRow, currentCol] = queue.shift() as [number, number]
    const key = `${currentRow}-${currentCol}`

    if (visited.has(key)) {
      continue
    }

    visited.add(key)

    const cell = board[currentRow][currentCol]

    if (cell.flagged || cell.revealed) {
      continue
    }

    cell.revealed = true

    if (cell.adjacent !== 0 || cell.mine) {
      continue
    }

    for (const [rowOffset, colOffset] of NEIGHBOR_OFFSETS) {
      const nextRow = currentRow + rowOffset
      const nextCol = currentCol + colOffset

      if (
        isInsideBoard(board, nextRow, nextCol) &&
        !board[nextRow][nextCol].mine &&
        !board[nextRow][nextCol].revealed
      ) {
        queue.push([nextRow, nextCol])
      }
    }
  }
}

// Altera o tabuleiro recebido: use só em uma cópia.
const revealAllMines = (board: Cell[][]): void => {
  for (const row of board) {
    for (const cell of row) {
      if (cell.mine) {
        cell.revealed = true
      }
    }
  }
}

export const isGameOver = (status: GameStatus): status is 'won' | 'lost' =>
  status === 'won' || status === 'lost'

export const countRevealedSafeCells = (board: Cell[][]): number =>
  board.flat().filter((cell) => !cell.mine && cell.revealed).length

const hasRevealedAllSafeCells = (board: Cell[][]): boolean =>
  board.every((row) => row.every((cell) => cell.mine || cell.revealed))

// Clique esquerdo. Devolve o mesmo estado quando a jogada não muda nada.
export const revealCell = (game: GameState, row: number, col: number): GameState => {
  if (isGameOver(game.status)) {
    return game
  }

  const cell = game.board[row][col]

  if (cell.revealed || cell.flagged) {
    return game
  }

  // Enquanto o jogo está 'ready' o tabuleiro ainda não tem minas.
  const board =
    game.status === 'ready'
      ? placeMines(game.board, row, col, Math.random, game.difficulty.mines)
      : cloneBoard(game.board)

  if (board[row][col].mine) {
    revealAllMines(board)
    return { ...game, board, status: 'lost' }
  }

  revealConnectedCells(board, row, col)

  return { ...game, board, status: hasRevealedAllSafeCells(board) ? 'won' : 'playing' }
}

// Clique direito. Devolve o mesmo estado quando a jogada não muda nada.
export const toggleFlag = (game: GameState, row: number, col: number): GameState => {
  if (isGameOver(game.status)) {
    return game
  }

  const cell = game.board[row][col]

  if (cell.revealed) {
    return game
  }

  if (!cell.flagged && game.flagsPlaced >= game.difficulty.mines) {
    return game
  }

  const board = cloneBoard(game.board)
  board[row][col].flagged = !cell.flagged

  return {
    ...game,
    board,
    flagsPlaced: game.flagsPlaced + (cell.flagged ? -1 : 1),
  }
}
