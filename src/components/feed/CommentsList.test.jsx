import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import CommentsList from './CommentsList'
import { REACTION_ORDER } from './ReactionStack'

const comment = (overrides = {}) => ({
  id: 1,
  author: { name: 'Emily' },
  createdAt: 'just now',
  message: 'First',
  reactionCounts: {},
  myReaction: null,
  replies: [],
  ...overrides,
})

describe('CommentsList reactions', () => {
  it('offers the seven reactions in order from the React button', () => {
    render(<CommentsList comments={[comment()]} />)
    const button = screen.getByRole('button', { name: 'React' })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('group', { name: 'Choose a reaction' })).toBeNull()

    fireEvent.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    const row = screen.getByRole('group', { name: 'Choose a reaction' })
    expect(within(row).getAllByRole('button').map((item) => item.title)).toEqual(REACTION_ORDER)
    expect(REACTION_ORDER).toEqual(['like', 'love', 'haha', 'wow', 'fire', 'applause', 'twins'])
  })

  it('reports the chosen reaction for that comment only and closes', () => {
    const onReact = vi.fn()
    const first = comment()
    const second = comment({ id: 2, message: 'Second' })
    render(<CommentsList comments={[first, second]} initialVisibleCount={2} onReact={onReact} />)

    fireEvent.click(screen.getAllByRole('button', { name: 'React' })[1])
    fireEvent.click(screen.getByRole('button', { name: 'React with Fire' }))

    expect(onReact).toHaveBeenCalledTimes(1)
    expect(onReact).toHaveBeenCalledWith(second, 'fire')
    expect(screen.queryByRole('group', { name: 'Choose a reaction' })).toBeNull()
  })

  it('marks the viewer’s own reaction and names it on the button', () => {
    render(<CommentsList comments={[comment({ myReaction: 'twins', reactionCounts: { twins: 2 } })]} />)
    const button = screen.getByRole('button', { name: 'Your reaction: Same Vibe. Change reaction' })
    fireEvent.click(button)
    expect(screen.getByRole('button', { name: 'React with Same Vibe' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'React with Like' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('still shows reactions that are no longer offered', () => {
    const { container } = render(<CommentsList comments={[comment({ reactionCounts: { sad: 1, fire: 3 } })]} />)
    const shown = [...container.querySelectorAll('.bond-comments__reaction-emoji')].map((item) => item.title)
    expect(shown).toEqual(['fire', 'sad'])
    expect(container.querySelector('.bond-comments__reaction-count').textContent).toBe('4')
  })

  it('opens with the keyboard, moves with the arrow keys and closes on Escape', () => {
    render(<CommentsList comments={[comment()]} />)
    const button = screen.getByRole('button', { name: 'React' })
    fireEvent.click(button, { detail: 0 })
    const like = screen.getByRole('button', { name: 'React with Like' })
    expect(like).toHaveFocus()

    fireEvent.keyDown(like, { key: 'ArrowRight' })
    expect(screen.getByRole('button', { name: 'React with Love' })).toHaveFocus()
    fireEvent.keyDown(document.activeElement, { key: 'ArrowLeft' })
    fireEvent.keyDown(document.activeElement, { key: 'ArrowLeft' })
    expect(screen.getByRole('button', { name: 'React with Same Vibe' })).toHaveFocus()

    fireEvent.keyDown(document.activeElement, { key: 'Escape' })
    expect(screen.queryByRole('group', { name: 'Choose a reaction' })).toBeNull()
    expect(button).toHaveFocus()
  })

  it('closes on a press outside', () => {
    render(<CommentsList comments={[comment()]} />)
    fireEvent.click(screen.getByRole('button', { name: 'React' }))
    fireEvent.pointerDown(document.body)
    expect(screen.queryByRole('group', { name: 'Choose a reaction' })).toBeNull()
  })

  it('asks a signed-out viewer to sign in instead of opening', () => {
    const onRequireAuth = vi.fn()
    render(<CommentsList comments={[comment()]} hasAuthSession={false} onRequireAuth={onRequireAuth} />)
    fireEvent.click(screen.getByRole('button', { name: 'React' }))
    expect(onRequireAuth).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('group', { name: 'Choose a reaction' })).toBeNull()
  })
})

describe('CommentsList reply Post button', () => {
  it('sends the reply on click, and is disabled while the field is empty', () => {
    const onSubmitReply = vi.fn()
    render(<CommentsList comments={[comment()]} onSubmitReply={onSubmitReply} />)
    fireEvent.click(screen.getByRole('button', { name: 'Reply' }))

    const post = screen.getByRole('button', { name: 'Post' })
    expect(post.disabled).toBe(true)

    fireEvent.change(screen.getByRole('textbox'), { target: { value: '  Love this  ' } })
    expect(post.disabled).toBe(false)
    fireEvent.click(post)

    expect(onSubmitReply).toHaveBeenCalledTimes(1)
    expect(onSubmitReply.mock.calls[0][1]).toBe('Love this')
  })
})

describe('CommentsList reply that fails to post', () => {
  it('keeps the typed text and says so when the host reports a failure', async () => {
    const onSubmitReply = vi.fn().mockResolvedValue(false)
    render(<CommentsList comments={[comment()]} onSubmitReply={onSubmitReply} />)
    fireEvent.click(screen.getByRole('button', { name: 'Reply' }))
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Love this' } })
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))

    expect((await screen.findByRole('alert')).textContent).toMatch(/not posted/)
    expect(screen.getByRole('textbox').value).toBe('Love this')
  })

  it('closes the reply field once the host has posted it', async () => {
    const onSubmitReply = vi.fn().mockResolvedValue(undefined)
    render(<CommentsList comments={[comment()]} onSubmitReply={onSubmitReply} />)
    fireEvent.click(screen.getByRole('button', { name: 'Reply' }))
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Love this' } })
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))

    await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull())
  })
})

describe('CommentsList reply field add-on', () => {
  it('hands the host the field, its value and a setter', () => {
    const renderComposerAddon = vi.fn(({ value, onChange }) => (
      <button type="button" onClick={() => onChange(`${value}🔥`)}>Add emoji</button>
    ))
    render(<CommentsList comments={[comment()]} renderComposerAddon={renderComposerAddon} />)
    expect(screen.queryByRole('button', { name: 'Add emoji' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Reply' }))
    const field = screen.getByRole('textbox')
    fireEvent.change(field, { target: { value: 'Nice ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add emoji' }))

    expect(field.value).toBe('Nice 🔥')
    expect(renderComposerAddon.mock.calls.at(-1)[0].inputRef.current).toBe(field)
  })
})
