// Parte visual do Campo Minado: desenha o tabuleiro e repassa os cliques.
// As regras do jogo ficam em ./game.ts.
import { useMemo, useState, type ReactElement } from 'react'
import Wins from '../modal/wins'
import {
  MINE_COUNT,
  SAFE_CELLS,
  countRevealedSafeCells,
  createInitialGame,
  isGameOver,
  revealCell,
  toggleFlag,
  type Cell,
  type GameState,
  type GameStatus,
} from './game'
import './minefield.css'

const STATUS_LABELS: Record<GameStatus, string> = {
  ready: 'Pronto para começar',
  playing: 'Jogo em andamento',
  won: 'Você venceu!',
  lost: 'Você perdeu!',
}

const getCellContent = (cell: Cell): string => {
  if (cell.flagged && !cell.revealed) {
    return '🚩'
  }

  if (cell.revealed && cell.mine) {
    return '💣'
  }

  if (cell.revealed && cell.adjacent > 0) {
    return String(cell.adjacent)
  }

  return ''
}

const getCellClasses = (cell: Cell): string =>
  [
    'cell',
    cell.revealed ? 'revealed' : 'hidden',
    cell.mine && cell.revealed ? 'mine' : '',
    cell.flagged && !cell.revealed ? 'flagged' : '',
    cell.adjacent > 0 && cell.revealed ? `cell-number-${cell.adjacent}` : '',
  ]
    .filter(Boolean)
    .join(' ')

const Minefield = (): ReactElement => {
  const [game, setGame] = useState<GameState>(createInitialGame)
  const { board, status, flagsPlaced } = game

  const flagsLeft = MINE_COUNT - flagsPlaced
  const revealedSafeCells = useMemo(() => countRevealedSafeCells(board), [board])

  const resetGame = (): void => {
    setGame(createInitialGame())
  }

  const handleCellReveal = (row: number, col: number): void => {
    setGame((current) => revealCell(current, row, col))
  }

  const handleFlagToggle = (row: number, col: number): void => {
    setGame((current) => toggleFlag(current, row, col))
  }

  return (
    <section className='minefield-panel'>
      <div className='game-header'>
        <div>
          <p className='label'>Status</p>
          <h2>{STATUS_LABELS[status]}</h2>
        </div>

        <button type='button' className='reset-button' onClick={resetGame}>
          Reiniciar
        </button>
      </div>

      <div className='stats-bar'>
        <div className='stat-box'>
          <span className='label'>Minas</span>
          <strong>{MINE_COUNT}</strong>
        </div>
        <div className='stat-box'>
          <span className='label'>Bandeiras</span>
          <strong>{flagsLeft}</strong>
        </div>
        <div className='stat-box'>
          <span className='label'>Seguras</span>
          <strong>
            {revealedSafeCells}/{SAFE_CELLS}
          </strong>
        </div>
      </div>

      <div className='board' role='grid' aria-label='Campo minado'>
        {board.map((row) =>
          row.map((cell) => (
            <button
              key={`${cell.row}-${cell.col}`}
              type='button'
              className={getCellClasses(cell)}
              onClick={() => handleCellReveal(cell.row, cell.col)}
              onContextMenu={(event) => {
                event.preventDefault()
                handleFlagToggle(cell.row, cell.col)
              }}
              aria-label={`Campo ${cell.row + 1}-${cell.col + 1}`}
            >
              {getCellContent(cell)}
            </button>
          )),
        )}
      </div>

      {isGameOver(status) && <Wins status={status} onRestart={resetGame} />}
    </section>
  )
}

export default Minefield
