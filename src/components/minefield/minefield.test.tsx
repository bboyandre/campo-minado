import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import Minefield from './minefield'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

// As minas são sorteadas no primeiro clique, nunca na célula clicada.
// Minas fixas: linha 0 inteira (8 minas) + (1,0) e (1,1).
// Clicar em (7,7), que não tem minas vizinhas, revela todas as células seguras.
// O primeiro clique dos testes precisa ser fora dessas posições: o mock só oferece
// estas 10 casas, e se uma delas for a clicada o sorteio nunca chega a 10 minas.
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

const mockMinePositions = (positions: Array<[number, number]> = MINES): void => {
  const values = positions.flatMap(([row, col]) => [(row + 0.5) / 8, (col + 0.5) / 8])
  let index = 0
  jest.spyOn(Math, 'random').mockImplementation(() => values[index++ % values.length])
}

describe('Minefield', () => {
  let container: HTMLDivElement
  let root: Root

  const cell = (row: number, col: number): HTMLButtonElement =>
    container.querySelector(
      `[aria-label="Campo ${row + 1}-${col + 1}"], [aria-label^="Campo ${row + 1}-${col + 1},"]`,
    ) as HTMLButtonElement

  const click = (row: number, col: number): void => {
    act(() => {
      cell(row, col).dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
  }

  const rightClick = (row: number, col: number): void => {
    act(() => {
      cell(row, col).dispatchEvent(
        new MouseEvent('contextmenu', { bubbles: true, cancelable: true }),
      )
    })
  }

  const stat = (label: string): string =>
    Array.from(container.querySelectorAll('.stat-box'))
      .find((box) => box.textContent?.startsWith(label))
      ?.querySelector('strong')?.textContent ?? ''

  beforeEach(() => {
    mockMinePositions()
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => {
      root.render(<Minefield />)
    })
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
    jest.restoreAllMocks()
  })

  it('renderiza 64 células e o estado inicial', () => {
    expect(container.querySelectorAll('.cell')).toHaveLength(64)
    expect(container.textContent).toContain('Pronto para começar')
    expect(stat('Minas')).toBe('10')
    expect(stat('Bandeiras')).toBe('10')
    expect(stat('Seguras')).toBe('0/54')
  })

  it('revela uma célula com número e inicia o jogo', () => {
    click(2, 0)

    expect(cell(2, 0).textContent).toBe('2')
    expect(cell(2, 0).className).toContain('revealed')
    expect(container.textContent).toContain('Jogo em andamento')
    expect(stat('Seguras')).toBe('1/54')
  })

  it('revela células vizinhas em cascata e vence quando todas as seguras são reveladas', () => {
    click(7, 7)

    expect(stat('Seguras')).toBe('54/54')
    expect(container.textContent).toContain('Você venceu!')
    expect(container.querySelector('.modal-action')).not.toBeNull()
  })

  it('não sorteia as minas antes do primeiro clique nem depois dele', () => {
    rightClick(7, 7)
    rightClick(7, 7)

    expect(Math.random).not.toHaveBeenCalled()

    click(2, 0)
    const callsAfterFirstClick = jest.mocked(Math.random).mock.calls.length

    expect(callsAfterFirstClick).toBeGreaterThan(0)

    click(2, 1)

    expect(jest.mocked(Math.random).mock.calls.length).toBe(callsAfterFirstClick)
  })

  it('o primeiro clique nunca é uma mina', () => {
    // O sorteio tenta (0,0) primeiro; como é a célula clicada, a 10ª mina vai para (2,2).
    mockMinePositions([...MINES, [2, 2]])

    click(0, 0)

    expect(cell(0, 0).className).toContain('revealed')
    expect(cell(0, 0).className).not.toContain('mine')
    expect(cell(0, 0).textContent).toBe('3')
    expect(container.textContent).toContain('Jogo em andamento')

    click(2, 2)

    expect(container.textContent).toContain('Você perdeu!')
  })

  it('mantém as bandeiras colocadas antes do primeiro clique', () => {
    rightClick(7, 6)
    click(2, 0)

    expect(cell(7, 6).textContent).toBe('🚩')
    expect(stat('Bandeiras')).toBe('9')
  })

  it('perde ao clicar em uma mina e revela todas as minas', () => {
    click(2, 0)
    click(0, 0)

    expect(container.textContent).toContain('Você perdeu!')
    expect(container.querySelectorAll('.cell.mine')).toHaveLength(10)
    expect(cell(0, 0).textContent).toBe('💣')
  })

  it('ignora cliques no tabuleiro depois do fim do jogo', () => {
    click(2, 0)
    click(0, 0)
    click(7, 7)
    rightClick(7, 6)

    expect(cell(7, 7).className).toContain('hidden')
    expect(stat('Bandeiras')).toBe('10')
  })

  it('coloca e remove bandeira com o clique direito', () => {
    rightClick(7, 7)

    expect(cell(7, 7).textContent).toBe('🚩')
    expect(stat('Bandeiras')).toBe('9')

    rightClick(7, 7)

    expect(cell(7, 7).textContent).toBe('')
    expect(stat('Bandeiras')).toBe('10')
  })

  it('navega pelo teclado com setas e alterna a bandeira com F', () => {
    const press = (target: HTMLElement, key: string): void => {
      act(() => {
        target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      })
    }

    expect(cell(0, 0).tabIndex).toBe(0)
    expect(cell(0, 1).tabIndex).toBe(-1)

    press(cell(0, 0), 'ArrowRight')
    expect(document.activeElement).toBe(cell(0, 1))
    expect(cell(0, 1).tabIndex).toBe(0)

    press(cell(0, 1), 'ArrowDown')
    expect(document.activeElement).toBe(cell(1, 1))

    press(cell(1, 1), 'ArrowUp')
    press(cell(0, 1), 'ArrowUp')
    expect(document.activeElement).toBe(cell(0, 1))

    press(cell(0, 1), 'f')
    expect(cell(0, 1).getAttribute('aria-label')).toBe('Campo 1-2, com bandeira')
    expect(stat('Bandeiras')).toBe('9')
  })

  it('mantém o tabuleiro na ordem do Tab ao trocar para um nível menor', () => {
    const select = container.querySelector('#difficulty') as HTMLSelectElement
    const choose = (value: string): void => {
      act(() => {
        select.value = value
        select.dispatchEvent(new Event('change', { bubbles: true }))
      })
    }

    choose('expert')
    act(() => {
      cell(11, 19).focus()
    })
    expect(cell(11, 19).tabIndex).toBe(0)

    choose('beginner')

    expect(cell(0, 0).tabIndex).toBe(0)
    expect(container.querySelectorAll('.cell[tabindex="0"]')).toHaveLength(1)
  })

  it('não intercepta atalhos do navegador com Ctrl, Meta ou Alt', () => {
    const shortcuts: KeyboardEventInit[] = [
      { key: 'f', ctrlKey: true },
      { key: 'f', metaKey: true },
      { key: 'ArrowLeft', altKey: true },
      { key: 'Home', ctrlKey: true },
    ]

    act(() => {
      cell(0, 1).focus()
    })

    for (const shortcut of shortcuts) {
      const event = new KeyboardEvent('keydown', { ...shortcut, bubbles: true, cancelable: true })
      act(() => {
        cell(0, 1).dispatchEvent(event)
      })

      expect(event.defaultPrevented).toBe(false)
      expect(document.activeElement).toBe(cell(0, 1))
      expect(stat('Bandeiras')).toBe('10')
    }
  })

  it('não revela célula com bandeira', () => {
    rightClick(7, 7)
    click(7, 7)

    expect(cell(7, 7).className).not.toContain('revealed')
    expect(container.textContent).toContain('Pronto para começar')
  })

  it('não coloca bandeira em célula já revelada', () => {
    click(2, 0)
    rightClick(2, 0)

    expect(cell(2, 0).textContent).toBe('2')
    expect(stat('Bandeiras')).toBe('10')
  })

  it('limita o número de bandeiras ao número de minas', () => {
    for (let col = 0; col < 8; col += 1) rightClick(7, col)
    rightClick(6, 0)
    rightClick(6, 1)
    expect(stat('Bandeiras')).toBe('0')

    rightClick(6, 2)

    expect(cell(6, 2).textContent).toBe('')
    expect(stat('Bandeiras')).toBe('0')
  })

  it('reinicia o jogo pelo botão e pelo modal', () => {
    rightClick(7, 7)
    click(2, 0)
    act(() => {
      ;(container.querySelector('.reset-button') as HTMLButtonElement).click()
    })

    expect(container.textContent).toContain('Pronto para começar')
    expect(stat('Bandeiras')).toBe('10')
    expect(stat('Seguras')).toBe('0/54')

    click(2, 0)
    click(0, 0)
    act(() => {
      ;(container.querySelector('.modal-action') as HTMLButtonElement).click()
    })

    expect(container.querySelector('.modal-overlay')).toBeNull()
    expect(container.textContent).toContain('Pronto para começar')
  })

  it('troca a dificuldade e redesenha o tabuleiro', () => {
    const select = container.querySelector('#difficulty') as HTMLSelectElement

    act(() => {
      select.value = 'expert'
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })

    expect(container.querySelectorAll('.cell')).toHaveLength(16 * 30)
    expect(stat('Minas')).toBe('99')
    expect(stat('Bandeiras')).toBe('99')
    expect(stat('Seguras')).toBe('0/381')
  })

  describe('cronômetro', () => {
    beforeEach(() => {
      jest.useFakeTimers()
    })

    afterEach(() => {
      jest.useRealTimers()
    })

    it('só começa no primeiro clique, para ao fim do jogo e zera no reinício', () => {
      expect(stat('Tempo')).toBe('000')

      act(() => {
        jest.advanceTimersByTime(3000)
      })
      expect(stat('Tempo')).toBe('000')

      click(2, 0)
      act(() => {
        jest.advanceTimersByTime(3000)
      })
      expect(stat('Tempo')).toBe('003')

      click(0, 0)
      act(() => {
        jest.advanceTimersByTime(3000)
      })
      expect(stat('Tempo')).toBe('003')

      act(() => {
        ;(container.querySelector('.reset-button') as HTMLButtonElement).click()
      })
      expect(stat('Tempo')).toBe('000')
    })

    it('mostra o tempo real mesmo quando o navegador atrasa a contagem', () => {
      click(2, 0)

      // Com a aba escondida o navegador segura o setInterval: o relógio anda um
      // minuto, mas nenhum toque acontece. O próximo precisa recuperar tudo.
      act(() => {
        jest.setSystemTime(Date.now() + 60_000)
        jest.advanceTimersByTime(1000)
      })
      expect(stat('Tempo')).toBe('061')
    })
  })
})
