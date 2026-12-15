/** Attach a title-only editor to a rendered todo row. */
export function bindInlineTodoTitle(row, todo, saveTitle) {
    const titleRow = row.querySelector('.todo-title-row')
    const trigger = titleRow.querySelector('.inline-title-trigger')

    trigger.addEventListener('click', event => {
        event.stopPropagation()
        const originalNodes = [...titleRow.childNodes]
        const titleElement = titleRow.querySelector('.todo-text')
        const list = row.parentElement
        let saving = false

        const form = document.createElement('form')
        form.className = 'inline-title-form'
        form.noValidate = true
        form.setAttribute('aria-label', `Edit title for ${todo.text}`)
        form.addEventListener('click', e => e.stopPropagation())

        const input = document.createElement('input')
        input.type = 'text'
        input.className = 'inline-title-input'
        input.value = todo.text
        input.required = true
        input.setAttribute('aria-label', 'Todo title')
        form.appendChild(input)

        const saveButton = document.createElement('button')
        saveButton.type = 'submit'
        saveButton.className = 'inline-title-save'
        saveButton.textContent = 'Save'
        form.appendChild(saveButton)

        const cancelButton = document.createElement('button')
        cancelButton.type = 'button'
        cancelButton.className = 'inline-title-cancel'
        cancelButton.textContent = 'Cancel'
        form.appendChild(cancelButton)

        const error = document.createElement('span')
        error.className = 'inline-title-error'
        error.setAttribute('role', 'alert')
        form.appendChild(error)

        function cancel(restoreFocus = true) {
            if (saving || !titleRow.contains(form)) return
            titleRow.replaceChildren(...originalNodes)
            if (restoreFocus) trigger.focus()
        }

        cancelButton.addEventListener('click', () => cancel())
        form.addEventListener('keydown', e => {
            if (e.key === 'Escape') {
                e.preventDefault()
                e.stopPropagation()
                cancel()
            }
        })
        form.addEventListener('focusout', e => {
            if (!form.contains(e.relatedTarget)) cancel(false)
        })
        form.addEventListener('submit', async e => {
            e.preventDefault()
            e.stopPropagation()
            if (saving) return

            const text = input.value.trim()
            if (!text) {
                error.textContent = 'Title cannot be empty.'
                input.focus()
                return
            }
            if (text === todo.text) {
                cancel()
                return
            }

            saving = true
            form.setAttribute('aria-busy', 'true')
            input.disabled = true
            saveButton.disabled = true
            cancelButton.disabled = true
            error.textContent = ''
            try {
                await saveTitle(todo.id, text)
                // The app normally re-renders after saving. Keep the row correct
                // when a caller uses this editor without a store subscription.
                if (row.isConnected && titleRow.contains(form)) {
                    titleElement.lastChild.textContent = text
                    titleRow.replaceChildren(...originalNodes)
                }
                const nextRow = [...list.querySelectorAll('.todo-item')]
                    .find(item => item.dataset.todoId === String(todo.id))
                nextRow?.querySelector('.inline-title-trigger')?.focus()
            } catch (saveError) {
                error.textContent = 'Could not save title. Try again.'
                input.disabled = false
                saveButton.disabled = false
                cancelButton.disabled = false
                input.focus()
            } finally {
                saving = false
                form.removeAttribute('aria-busy')
            }
        })

        titleRow.replaceChildren(form)
        input.focus()
        input.select()
    })
}
