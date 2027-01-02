// Parte visual do Campo Minado: desenha o tabuleiro e repassa os cliques.
// As regras do jogo ficam em ./game.ts.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactElement } from 'react'
import Wins from '../modal/wins'
import {
  DIFFICULTIES,
  getSafeCells,
  countRevealedSafeCells,
  createInitialGame,
  isGameOver,
  revealCell,
  toggleFlag,
  type Cell,
  type DifficultyId,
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

const formatTime = (seconds: number): string => String(Math.min(seconds, 999)).padStart(3, '0')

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

const getCellLabel = (cell: Cell): string => {
  const position = `Campo ${cell.row + 1}-${cell.col + 1}`

  if (cell.flagged && !cell.revealed) {
    return `${position}, com bandeira`
  }

  if (!cell.revealed) {
    return position
  }

  if (cell.mine) {
    return `${position}, mina`
  }

  return `${position}, ${cell.adjacent} ${cell.adjacent === 1 ? 'mina vizinha' : 'minas vizinhas'}`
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
  const [seconds, setSeconds] = useState(0)
  const [focused, setFocused] = useState({ row: 0, col: 0 })
  const cellRefs = useRef<Map<string, HTMLButtonElement>>(new Map())
  const { board, status, flagsPlaced, difficulty } = game

  // O cronômetro começa no primeiro clique e para quando o jogo termina.
  // O tempo vem da hora de início, e não da soma dos toques do setInterval, porque
  // o navegador pode atrasá-los quando a aba está escondida.
  useEffect(() => {
    if (status !== 'playing') {
      return undefined
    }

    const startedAt = Date.now()
    const interval = setInterval(() => {
      setSeconds(Math.floor((Date.now() - startedAt) / 1000))
    }, 1000)
    return () => clearInterval(interval)
  }, [status])

  const flagsLeft = difficulty.mines - flagsPlaced
  const revealedSafeCells = useMemo(() => countRevealedSafeCells(board), [board])

  const startGame = (difficultyId: DifficultyId): void => {
    setSeconds(0)
    setFocused({ row: 0, col: 0 })
    setGame(createInitialGame(DIFFICULTIES[difficultyId]))
  }

  const resetGame = (): void => startGame(difficulty.id)

  const handleCellReveal = (row: number, col: number): void => {
    setGame((current) => revealCell(current, row, col))
  }

  const handleFlagToggle = (row: number, col: number): void => {
    setGame((current) => toggleFlag(current, row, col))
  }

  // Navegação por teclado: setas movem o foco, Home/End vão ao início/fim da linha
  // e F alterna a bandeira. Enter/Espaço revelam (comportamento do botão).
  const handleCellKeyDown = (event: KeyboardEvent<HTMLButtonElement>, cell: Cell): void => {
    // Atalhos com modificadores (Ctrl+F, Alt+← etc.) continuam sendo do navegador.
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return
    }

    const lastRow = difficulty.rows - 1
    const lastCol = difficulty.cols - 1
    let { row, col } = cell

    switch (event.key) {
      case 'ArrowUp':
        row = Math.max(0, row - 1)
        break
      case 'ArrowDown':
        row = Math.min(lastRow, row + 1)
        break
      case 'ArrowLeft':
        col = Math.max(0, col - 1)
        break
      case 'ArrowRight':
        col = Math.min(lastCol, col + 1)
        break
      case 'Home':
        col = 0
        break
      case 'End':
        col = lastCol
        break
      case 'f':
      case 'F':
        event.preventDefault()
        handleFlagToggle(cell.row, cell.col)
        return
      default:
        return
    }

    event.preventDefault()
    setFocused({ row, col })
    cellRefs.current.get(`${row}-${col}`)?.focus()
  }

  return (
    <section className={`minefield-panel ${difficulty.cols > 16 ? 'minefield-panel-wide' : ''}`}>
      <div className='game-header'>
        <div>
          <p className='label'>Status</p>
          <h2>{STATUS_LABELS[status]}</h2>
        </div>

        <button type='button' className='reset-button' onClick={resetGame}>
          Reiniciar
        </button>
      </div>

      <div className='difficulty-picker'>
        <label className='label' htmlFor='difficulty'>
          Dificuldade
        </label>
        <select
          id='difficulty'
          value={difficulty.id}
          onChange={(event) => startGame(event.target.value as DifficultyId)}
        >
          {Object.values(DIFFICULTIES).map((option) => (
            <option key={option.id} value={option.id}>
              {option.label} ({option.cols}×{option.rows}, {option.mines} minas)
            </option>
          ))}
        </select>
      </div>

      <div className='stats-bar'>
        <div className='stat-box'>
          <span className='label'>Minas</span>
          <strong>{difficulty.mines}</strong>
        </div>
        <div className='stat-box'>
          <span className='label'>Bandeiras</span>
          <strong>{flagsLeft}</strong>
        </div>
        <div className='stat-box'>
          <span className='label'>Seguras</span>
          <strong>
            {revealedSafeCells}/{getSafeCells(difficulty)}
          </strong>
        </div>
        <div className='stat-box'>
          <span className='label'>Tempo</span>
          <strong>{formatTime(seconds)}</strong>
        </div>
      </div>

      <div
        className={`board ${difficulty.cols > 8 ? 'board-dense' : ''}`}
        role='grid'
        aria-label='Campo minado'
        style={{
          gridTemplateColumns: `repeat(${difficulty.cols}, minmax(${difficulty.cols > 8 ? '26px' : '0px'}, 1fr))`,
        }}
      >
        {board.map((row) =>
          row.map((cell) => (
            <button
              key={`${cell.row}-${cell.col}`}
              type='button'
              className={getCellClasses(cell)}
              ref={(element) => {
                if (element) {
                  cellRefs.current.set(`${cell.row}-${cell.col}`, element)
                }
              }}
              tabIndex={cell.row === focused.row && cell.col === focused.col ? 0 : -1}
              onFocus={() => setFocused({ row: cell.row, col: cell.col })}
              onKeyDown={(event) => handleCellKeyDown(event, cell)}
              onClick={() => handleCellReveal(cell.row, cell.col)}
              onContextMenu={(event) => {
                event.preventDefault()
                handleFlagToggle(cell.row, cell.col)
              }}
              aria-label={getCellLabel(cell)}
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
