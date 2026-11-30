// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { bindInlineTodoTitle } from '../../src/ui/InlineTodoTitle.js'

function setup(saveTitle = vi.fn(async () => {})) {
    document.body.innerHTML = `
        <ul class="todo-list">
            <li class="todo-item" data-todo-id="todo-1">
                <div class="todo-title-row">
                    <span class="todo-text">Original title</span>
                    <button type="button" class="inline-title-trigger">Rename</button>
                </div>
            </li>
        </ul>
    `
    const row = document.querySelector('.todo-item')
    const modalOpen = vi.fn()
    row.querySelector('.todo-text').addEventListener('click', modalOpen)
    bindInlineTodoTitle(row, { id: 'todo-1', text: 'Original title' }, saveTitle)
    return { row, saveTitle, modalOpen }
}

function submit(row) {
    row.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
}

describe('inline todo title editor', () => {
    beforeEach(() => {
        document.body.innerHTML = ''
    })

    it('opens from the Rename control and leaves full-modal title click intact', () => {
        const { row, modalOpen } = setup()
        row.querySelector('.inline-title-trigger').click()
        expect(row.querySelector('.inline-title-input').value).toBe('Original title')
        expect(document.activeElement.className).toBe('inline-title-input')
        expect(modalOpen).not.toHaveBeenCalled()
        row.querySelector('.inline-title-cancel').click()
        expect(document.activeElement.className).toBe('inline-title-trigger')
        row.querySelector('.todo-text').click()
        expect(modalOpen).toHaveBeenCalledTimes(1)
    })

    it('saves a trimmed title and restores the row without HTML interpretation', async () => {
        const { row, saveTitle } = setup()
        row.querySelector('.inline-title-trigger').click()
        row.querySelector('.inline-title-input').value = '  <b>Safe</b>  '
        submit(row)
        await vi.waitFor(() => expect(saveTitle).toHaveBeenCalledWith('todo-1', '<b>Safe</b>'))
        await vi.waitFor(() => expect(row.querySelector('.todo-text').textContent).toBe('<b>Safe</b>'))
        expect(row.querySelector('.todo-text b')).toBeNull()
        expect(document.activeElement.className).toBe('inline-title-trigger')
    })

    it('rejects empty input and skips an unchanged title', async () => {
        const { row, saveTitle } = setup()
        row.querySelector('.inline-title-trigger').click()
        row.querySelector('.inline-title-input').value = '  '
        submit(row)
        expect(row.querySelector('[role="alert"]').textContent).toBe('Title cannot be empty.')
        expect(saveTitle).not.toHaveBeenCalled()
        row.querySelector('.inline-title-input').value = ' Original title '
        submit(row)
        expect(row.querySelector('.inline-title-form')).toBeNull()
        expect(saveTitle).not.toHaveBeenCalled()
    })

    it('cancels on Escape or focus leaving the editor', () => {
        const { row, saveTitle } = setup()
        row.querySelector('.inline-title-trigger').click()
        row.querySelector('.inline-title-input').value = 'Draft'
        row.querySelector('.inline-title-input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        expect(row.querySelector('.todo-text').textContent).toBe('Original title')
        row.querySelector('.inline-title-trigger').click()
        row.querySelector('.inline-title-input').value = 'Another draft'
        row.querySelector('.inline-title-input').dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: document.body }))
        expect(row.querySelector('.inline-title-form')).toBeNull()
        expect(saveTitle).not.toHaveBeenCalled()
    })

    it('keeps the draft on failure and blocks duplicate submissions while saving', async () => {
        let rejectSave
        const saveTitle = vi.fn(() => new Promise((resolve, reject) => { rejectSave = reject }))
        const { row } = setup(saveTitle)
        row.querySelector('.inline-title-trigger').click()
        row.querySelector('.inline-title-input').value = 'Retry title'
        submit(row)
        submit(row)
        expect(saveTitle).toHaveBeenCalledTimes(1)
        expect(row.querySelector('.inline-title-save').disabled).toBe(true)
        rejectSave(new Error('Offline'))
        await vi.waitFor(() => expect(row.querySelector('[role="alert"]').textContent).toContain('Could not save'))
        expect(row.querySelector('.inline-title-input').value).toBe('Retry title')
        expect(row.querySelector('.inline-title-save').disabled).toBe(false)
    })
})
