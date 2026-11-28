import { store } from '../core/store.js'
import { escapeHtml } from '../utils/security.js'
import { getChecklistItems, addChecklistItem, updateChecklistItem, deleteChecklistItem } from '../services/checklist.js'

const expandedTodos = new Set()

export function getChecklistMarkup(todo) {
    if (!store.get('checklistAvailable') || todo.template_id || todo.is_template) return ''

    const items = getChecklistItems(todo.id)
    const done = items.filter(item => item.completed).length
    const expanded = expandedTodos.has(String(todo.id))
    const panelId = `todo-checklist-${todo.id}`

    return `
        <div class="todo-checklist">
            <button type="button" class="todo-checklist-toggle" aria-expanded="${expanded}" aria-controls="${panelId}" aria-label="Checklist for ${escapeHtml(todo.text)}: ${done} of ${items.length} complete">
                Checklist ${done}/${items.length}
            </button>
            <div class="todo-checklist-panel" id="${panelId}" ${expanded ? '' : 'hidden'}>
                <ul class="todo-checklist-list" aria-label="Checklist items for ${escapeHtml(todo.text)}">
                    ${items.map(item => `
                        <li class="todo-checklist-item" data-checklist-id="${item.id}">
                            <label class="todo-checklist-label">
                                <input type="checkbox" class="todo-checklist-checkbox" ${item.completed ? 'checked' : ''} aria-label="Complete ${escapeHtml(item.text)}">
                                <span class="todo-checklist-text ${item.completed ? 'completed' : ''}">${escapeHtml(item.text)}</span>
                            </label>
                            <button type="button" class="todo-checklist-edit" aria-label="Rename ${escapeHtml(item.text)}">Rename</button>
                            <button type="button" class="todo-checklist-delete" aria-label="Delete ${escapeHtml(item.text)}">Delete</button>
                        </li>
                    `).join('')}
                </ul>
                <form class="todo-checklist-add">
                    <input class="todo-checklist-add-input" type="text" maxlength="500" aria-label="New checklist item" placeholder="Add checklist item">
                    <button type="submit">Add</button>
                </form>
            </div>
        </div>
    `
}

export function bindChecklistControls(todoElement, todo) {
    const root = todoElement.querySelector('.todo-checklist')
    if (!root) return

    root.addEventListener('click', event => {
        // The row uses modifier clicks for multi-selection. Let those clicks
        // reach it when the checklist toggle occupies the row's click target.
        if (!event.target.closest('.todo-checklist-panel') &&
            (event.ctrlKey || event.metaKey || event.shiftKey)) return
        event.stopPropagation()
    })
    const toggle = root.querySelector('.todo-checklist-toggle')
    const panel = root.querySelector('.todo-checklist-panel')
    toggle.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey) return
        const expanded = !expandedTodos.has(String(todo.id))
        if (expanded) expandedTodos.add(String(todo.id))
        else expandedTodos.delete(String(todo.id))
        toggle.setAttribute('aria-expanded', String(expanded))
        panel.hidden = !expanded
    })

    root.querySelector('.todo-checklist-add').addEventListener('submit', async event => {
        event.preventDefault()
        const form = event.currentTarget
        const input = form.querySelector('input')
        const text = input.value.trim()
        if (!text) return
        form.querySelector('button').disabled = true
        try {
            await addChecklistItem(todo.id, text)
            const nextInput = document.getElementById(`todo-checklist-${todo.id}`)?.querySelector('.todo-checklist-add-input')
            nextInput?.focus()
        } catch (error) {
            alert(`Could not add checklist item: ${error.message}`)
            form.querySelector('button').disabled = false
        }
    })

    root.querySelectorAll('.todo-checklist-item').forEach(row => {
        const itemId = row.dataset.checklistId
        row.querySelector('.todo-checklist-checkbox').addEventListener('change', async event => {
            const checkbox = event.currentTarget
            try {
                await updateChecklistItem(itemId, { completed: checkbox.checked })
            } catch (error) {
                checkbox.checked = !checkbox.checked
                alert(`Could not update checklist item: ${error.message}`)
            }
        })

        row.querySelector('.todo-checklist-edit').addEventListener('click', () => {
            const textElement = row.querySelector('.todo-checklist-text')
            if (!textElement) return
            const input = document.createElement('input')
            input.className = 'todo-checklist-rename-input'
            input.type = 'text'
            input.maxLength = 500
            input.value = textElement.textContent
            input.setAttribute('aria-label', 'Rename checklist item')
            textElement.replaceWith(input)
            input.focus()
            input.select()

            let finished = false
            const save = async () => {
                if (finished) return
                finished = true
                const text = input.value.trim()
                if (!text || text === textElement.textContent) {
                    input.replaceWith(textElement)
                    return
                }
                try {
                    await updateChecklistItem(itemId, { text })
                } catch (error) {
                    input.replaceWith(textElement)
                    alert(`Could not rename checklist item: ${error.message}`)
                }
            }
            input.addEventListener('keydown', event => {
                if (event.key === 'Enter') {
                    event.preventDefault()
                    save()
                } else if (event.key === 'Escape') {
                    finished = true
                    input.replaceWith(textElement)
                }
            })
            input.addEventListener('blur', save)
        })

        row.querySelector('.todo-checklist-delete').addEventListener('click', async event => {
            const button = event.currentTarget
            button.disabled = true
            try {
                await deleteChecklistItem(itemId)
            } catch (error) {
                button.disabled = false
                alert(`Could not delete checklist item: ${error.message}`)
            }
        })
    })
}
