import { store } from '../core/store.js'
import { escapeHtml, validateColor } from '../utils/security.js'
import { formatDateBadge, getDateGroup, getDateGroupLabel } from '../utils/dates.js'
import { getFilteredTodos, toggleTodo, deleteTodo, updateTodoProject, updateTodoGtdStatus, updateTodoTitle, getProjectTodoCount, toggleTodoSelection, selectTodoRange } from '../services/todos.js'
import { deleteRecurringSeries, generateNextRecurrence } from '../services/todos-recurrence.js'
import { getProjectPath, selectProject } from '../services/projects.js'
import { getCategoryById } from '../services/categories.js'
import { getPriorityById } from '../services/priorities.js'
import { getContextById } from '../services/contexts.js'
import { getDailyQuote } from '../services/quotes.js'
import { getIcon } from '../utils/icons.js'
import { getChecklistMarkup, bindChecklistControls } from './TodoChecklist.js'
import { getChecklistItems } from '../services/checklist.js'
import { bindInlineTodoTitle } from './InlineTodoTitle.js'
import { renderScheduledCalendar } from './ScheduledCalendar.js'

/**
 * Get human-readable label for a GTD status
 * @param {string} status - GTD status
 * @returns {string} Human-readable label
 */
export function getGtdStatusLabel(status) {
    const labels = {
        'inbox': 'Inbox',
        'next_action': 'Next',
        'scheduled': 'Scheduled',
        'waiting_for': 'Waiting',
        'someday_maybe': 'Someday',
        'done': 'Done'
    }
    return labels[status] || status
}

/**
 * Render the projects view (when "All Projects" is selected)
 * @param {HTMLElement} container - Container element
 * @param {Function} onProjectClick - Callback when a project is clicked
 */
export function renderProjectsView(container, onProjectClick) {
    const projects = store.get('projects')

    if (projects.length === 0) {
        container.innerHTML = '<div class="empty-state">No projects yet. Create one in the sidebar!</div>'
        return
    }

    renderProjectCards(container, projects, null, 0, onProjectClick)
}

/**
 * Recursively render project cards in the "All Projects" view
 * @param {HTMLElement} container - Container element
 * @param {Array} projects - All projects
 * @param {string|null} parentId - Parent ID filter
 * @param {number} depth - Current depth
 * @param {Function} onProjectClick - Click callback
 */
function renderProjectCards(container, projects, parentId, depth, onProjectClick) {
    const children = projects
        .filter(p => (p.parent_id || null) === parentId)
        .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))

    children.forEach(project => {
        const count = getProjectTodoCount(project.id)
        const li = document.createElement('li')
        li.className = 'project-card'
        if (depth > 0) {
            li.style.marginLeft = `${depth * 24}px`
        }
        li.innerHTML = `
            <span class="project-card-color" style="background-color: ${validateColor(project.color)}"></span>
            <span class="project-card-name">${escapeHtml(project.name)}</span>
            <span class="project-card-count">${count} ${count === 1 ? 'item' : 'items'}</span>
        `
        li.addEventListener('click', () => onProjectClick(project.id))
        container.appendChild(li)

        // Render children
        renderProjectCards(container, projects, project.id, depth + 1, onProjectClick)
    })
}

/**
 * Render the todo list
 * @param {HTMLElement} container - Container element
 * @param {Object} options - Render options
 * @param {Function} options.onEditTodo - Callback to edit a todo
 * @param {Function} options.onProjectClick - Callback when a project card is clicked
 */
export function renderTodos(container, options = {}) {
    const { onEditTodo, onProjectClick } = options
    const state = store.state

    container.innerHTML = ''

    // Show projects view when "All Projects" is selected
    if (state.showProjectsView) {
        renderProjectsView(container, onProjectClick)
        return
    }

    // Show project title header when a project is selected
    if (state.selectedProjectId !== null) {
        const project = state.projects.find(p => p.id === state.selectedProjectId)
        if (project) {
            const header = document.createElement('li')
            header.className = 'project-title-header'
            const descriptionHtml = project.description
                ? `<span class="project-title-description">${escapeHtml(project.description)}</span>`
                : ''

            // Build breadcrumb for subprojects
            const path = getProjectPath(project.id)
            let titleHtml
            if (path.length > 1) {
                // Show breadcrumb: Parent > Child > Current
                const breadcrumbParts = path.map((p, i) => {
                    if (i < path.length - 1) {
                        return `<span class="project-breadcrumb-link" data-project-id="${p.id}">${escapeHtml(p.name)}</span>`
                    }
                    return `<span class="project-breadcrumb-current">${escapeHtml(p.name)}</span>`
                })
                titleHtml = `<span class="project-title-breadcrumb">${breadcrumbParts.join('<span class="project-breadcrumb-separator"> / </span>')}</span>`
            } else {
                titleHtml = `<span class="project-title-text">${escapeHtml(project.name)}</span>`
            }

            header.innerHTML = `
                ${titleHtml}
                ${descriptionHtml}
            `

            // Add click handlers for breadcrumb links
            header.querySelectorAll('.project-breadcrumb-link').forEach(link => {
                link.addEventListener('click', (e) => {
                    e.stopPropagation()
                    selectProject(link.dataset.projectId)
                })
            })

            container.appendChild(header)
        }
    }

    const filteredTodos = getFilteredTodos()

    if (state.selectedGtdStatus === 'scheduled' && state.scheduledView === 'calendar') {
        renderScheduledCalendar(container, filteredTodos, onEditTodo)
        return
    }

    if (filteredTodos.length === 0) {
        // Special zen state for empty Inbox
        if (state.selectedGtdStatus === 'inbox') {
            const zenState = document.createElement('li')
            zenState.className = 'inbox-zen-state-wrapper'
            zenState.innerHTML = `
                <div class="inbox-zen-state">
                    <svg class="zen-illustration" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <!-- Calm water ripples -->
                        <ellipse cx="60" cy="95" rx="50" ry="8" fill="url(#waterGradient)" opacity="0.3"/>
                        <ellipse cx="60" cy="95" rx="35" ry="5" fill="url(#waterGradient)" opacity="0.5"/>
                        <ellipse cx="60" cy="95" rx="20" ry="3" fill="url(#waterGradient)" opacity="0.7"/>
                        <!-- Lotus flower -->
                        <g transform="translate(60, 70)">
                            <!-- Back petals -->
                            <ellipse cx="-18" cy="-5" rx="12" ry="20" fill="#E8B4D8" transform="rotate(-30)"/>
                            <ellipse cx="18" cy="-5" rx="12" ry="20" fill="#E8B4D8" transform="rotate(30)"/>
                            <!-- Middle petals -->
                            <ellipse cx="-10" cy="-8" rx="10" ry="22" fill="#F0C4E4" transform="rotate(-15)"/>
                            <ellipse cx="10" cy="-8" rx="10" ry="22" fill="#F0C4E4" transform="rotate(15)"/>
                            <!-- Front petal -->
                            <ellipse cx="0" cy="-10" rx="9" ry="24" fill="#F8D8EE"/>
                            <!-- Center -->
                            <circle cx="0" cy="0" r="6" fill="#FFE4A0"/>
                            <circle cx="-2" cy="-1" r="1" fill="#E8C870"/>
                            <circle cx="2" cy="-1" r="1" fill="#E8C870"/>
                            <circle cx="0" cy="2" r="1" fill="#E8C870"/>
                        </g>
                        <!-- Gradient definitions -->
                        <defs>
                            <linearGradient id="waterGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                                <stop offset="0%" style="stop-color:#667eea;stop-opacity:0.3"/>
                                <stop offset="50%" style="stop-color:#764ba2;stop-opacity:0.5"/>
                                <stop offset="100%" style="stop-color:#667eea;stop-opacity:0.3"/>
                            </linearGradient>
                        </defs>
                    </svg>
                    <h3 class="zen-title">Inbox Zero</h3>
                    <p class="zen-message">Your mind is clear. All items have been processed. Take a moment to breathe.</p>
                    <div class="zen-quote-container" id="zenQuoteContainer"></div>
                </div>
            `
            container.appendChild(zenState)

            // Load daily quote asynchronously
            const quoteContainer = document.getElementById('zenQuoteContainer')
            getDailyQuote().then(({ quote, author }) => {
                quoteContainer.innerHTML = `
                    <blockquote class="zen-quote">
                        <p class="zen-quote-text">\u201C${escapeHtml(quote)}\u201D</p>
                        <footer class="zen-quote-author">\u2014 ${escapeHtml(author)}</footer>
                    </blockquote>
                `
                quoteContainer.classList.add('loaded')
            })
        } else {
            let emptyMsg
            if (state.searchQuery) {
                emptyMsg = 'No todos match your search.'
            } else if (state.selectedCategoryIds.size === 0) {
                emptyMsg = 'No todos yet. Add one above!'
            } else {
                emptyMsg = 'No todos in selected categories.'
            }
            const emptyState = document.createElement('li')
            emptyState.className = 'empty-state-wrapper'
            emptyState.innerHTML = `<div class="empty-state">${emptyMsg}</div>`
            container.appendChild(emptyState)
        }
        return
    }

    // Track current date group for section headers in Scheduled view
    let currentDateGroup = null

    filteredTodos.forEach(todo => {
        // Add section header for Scheduled and Project views
        if (state.selectedGtdStatus === 'scheduled' || state.selectedProjectId !== null) {
            const dateGroup = todo.due_date ? getDateGroup(todo.due_date) : 'no-date'
            if (dateGroup !== currentDateGroup) {
                currentDateGroup = dateGroup
                const header = document.createElement('li')
                header.className = `scheduled-section-header ${dateGroup}`
                // Note: getDateGroupLabel returns safe static strings from a fixed map
                header.innerHTML = `<span class="section-header-text">${escapeHtml(getDateGroupLabel(dateGroup))}</span>`
                container.appendChild(header)
            }
        }

        const li = document.createElement('li')
        // Derive completed state from gtd_status (unified status)
        const isCompleted = todo.gtd_status === 'done'
        const isSelected = state.selectedTodoIds.has(todo.id)
        li.className = `todo-item ${isCompleted ? 'completed' : ''} ${isSelected ? 'selected' : ''}`
        li.dataset.todoId = todo.id

        const category = todo.category_id ? (getCategoryById(todo.category_id) ?? null) : null
        const categoryBadge = category
            ? `<span class="todo-category-badge" style="background-color: ${validateColor(category.color)}">${escapeHtml(category.name)}</span>`
            : ''

        const priority = todo.priority_id ? (getPriorityById(todo.priority_id) ?? null) : null
        const priorityBadge = priority
            ? `<span class="todo-priority-badge" style="background-color: ${validateColor(priority.color)}">${escapeHtml(priority.name)}</span>`
            : ''

        const gtdStatus = todo.gtd_status || 'inbox'
        const gtdBadge = `<span class="todo-gtd-badge ${gtdStatus}">${escapeHtml(getGtdStatusLabel(gtdStatus))}</span>`

        const context = todo.context_id ? (getContextById(todo.context_id) ?? null) : null
        const contextBadge = context
            ? `<span class="todo-context-badge">${escapeHtml(context.name)}</span>`
            : ''

        const dateBadge = todo.due_date ? formatDateBadge(todo.due_date) : ''

        const commentHtml = todo.comment
            ? `<div class="todo-comment">${escapeHtml(todo.comment)}</div>`
            : ''

        // Recurring icon for todos linked to a template
        const recurringIcon = todo.template_id
            ? `<span class="recurring-icon" title="Recurring">${getIcon('repeat', { size: 14 })}</span>`
            : ''

        if (category) {
            li.style.borderLeftColor = validateColor(category.color)
        }

        li.innerHTML = `
            <span class="drag-handle" draggable="true">${getIcon('drag-handle', { size: 14 })}</span>
            <input
                type="checkbox"
                class="todo-checkbox"
                ${isCompleted ? 'checked' : ''}
                data-id="${todo.id}"
            >
            <div class="todo-content">
                <div class="todo-title-row">
                    <span class="todo-text">${recurringIcon}${escapeHtml(todo.text)}</span>
                    <button type="button" class="inline-title-trigger" aria-label="Edit title">Rename</button>
                </div>
                ${commentHtml}
                ${getChecklistMarkup(todo)}
            </div>
            <div class="todo-meta">
                ${gtdBadge}
                ${priorityBadge}
                ${contextBadge}
                ${dateBadge}
                ${categoryBadge}
            </div>
            <button class="delete-btn" data-id="${todo.id}">Delete</button>
        `

        li.addEventListener('click', (e) => {
            if (e.target.closest('.todo-checkbox') || e.target.closest('.delete-btn') || e.target.closest('.drag-handle')) return
            if (!e.shiftKey && !e.metaKey && !e.ctrlKey) {
                if (e.target.closest('.todo-text')) return
            }
            if (e.shiftKey) {
                e.preventDefault()
                const visibleTodoIds = filteredTodos.map(t => t.id)
                selectTodoRange(todo.id, visibleTodoIds)
            } else if (e.metaKey || e.ctrlKey) {
                e.preventDefault()
                toggleTodoSelection(todo.id)
            }
        })

        // Drag handle events
        const dragHandle = li.querySelector('.drag-handle')
        dragHandle.addEventListener('dragstart', (e) => {
            e.dataTransfer.setData('text/plain', todo.id)
            e.dataTransfer.effectAllowed = 'move'
            li.classList.add('dragging')
        })
        dragHandle.addEventListener('dragend', () => {
            li.classList.remove('dragging')
        })

        const checkbox = li.querySelector('.todo-checkbox')
        checkbox.addEventListener('change', async () => {
            try {
                await toggleTodo(todo.id)
            } catch (error) {
                alert(`Could not update todo: ${error.message}`)
            }
        })
        bindChecklistControls(li, todo)
        bindInlineTodoTitle(li, todo, updateTodoTitle)

        // Click on todo text opens edit modal
        const todoText = li.querySelector('.todo-text')
        todoText.addEventListener('click', (e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey) return
            if (onEditTodo) onEditTodo(todo.id)
        })

        const deleteBtn = li.querySelector('.delete-btn')
        deleteBtn.addEventListener('click', () => {
            if (todo.template_id) {
                showRecurringDeleteDialog(todo)
            } else {
                deleteTodo(todo.id)
            }
        })

        container.appendChild(li)
    })
}

/**
 * Show a dialog when deleting a recurring todo instance.
 * Asks the user whether to delete just this occurrence or the entire series.
 * "This occurrence" deletes the instance and generates the next one so the
 * series continues. "Entire series" removes the template and all instances.
 */
function showRecurringDeleteDialog(todo) {
    const overlay = document.createElement('div')
    overlay.className = 'recurring-delete-overlay'
    overlay.innerHTML = `
        <div class="recurring-delete-dialog" role="dialog" aria-modal="true" aria-label="Delete recurring task">
            <h3 class="recurring-delete-title">Recurring task</h3>
            <p class="recurring-delete-body">What would you like to delete?</p>
            <div class="recurring-delete-actions">
                <button class="recurring-delete-btn-occurrence">This occurrence only</button>
                <button class="recurring-delete-btn-series">Entire series</button>
                <button class="recurring-delete-btn-cancel">Cancel</button>
            </div>
        </div>
    `

    const close = () => overlay.remove()

    overlay.querySelector('.recurring-delete-btn-occurrence').addEventListener('click', async () => {
        close()
        const checklistSnapshot = getChecklistItems(todo.id)
        try {
            // Generate before deleting so a failed checklist copy leaves the
            // source occurrence available for a later retry.
            if (todo.template_id) {
                const today = new Date().toISOString().split('T')[0]
                await generateNextRecurrence(todo.template_id, todo.due_date || today, checklistSnapshot)
            }
            await deleteTodo(todo.id)
        } catch (error) {
            alert(`Could not delete occurrence: ${error.message}`)
        }
    })

    overlay.querySelector('.recurring-delete-btn-series').addEventListener('click', async () => {
        close()
        await deleteRecurringSeries(todo.template_id)
    })

    overlay.querySelector('.recurring-delete-btn-cancel').addEventListener('click', close)
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close() })

    // Close on Escape
    const onKey = (e) => { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', onKey) } }
    document.addEventListener('keydown', onKey)

    document.body.appendChild(overlay)
    overlay.querySelector('.recurring-delete-btn-occurrence').focus()
}
