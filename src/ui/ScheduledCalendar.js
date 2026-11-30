import { store } from '../core/store.js'

function dateKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

/** Build Sunday-first weeks using local calendar dates, without UTC conversion. */
export function getCalendarDays(monthKey) {
    const [year, month] = monthKey.split('-').map(Number)
    const first = new Date(year, month - 1, 1, 12)
    const last = new Date(year, month, 0, 12)
    const count = Math.ceil((first.getDay() + last.getDate()) / 7) * 7

    return Array.from({ length: count }, (_, index) => {
        const date = new Date(year, month - 1, index - first.getDay() + 1, 12)
        return { key: dateKey(date), date, inMonth: date.getMonth() === month - 1 }
    })
}

function moveMonth(monthKey, offset) {
    const [year, month] = monthKey.split('-').map(Number)
    const date = new Date(year, month - 1 + offset, 1, 12)
    return dateKey(date).slice(0, 7)
}

function setMonth(monthKey, selectedDate, focusSelector) {
    store.set('calendarMonth', monthKey)
    store.set('calendarSelectedDate', selectedDate)
    document.querySelector(focusSelector)?.focus()
}

/** Render the Scheduled view's month calendar into the todo list container. */
export function renderScheduledCalendar(container, todos, onEditTodo) {
    const today = dateKey(new Date())
    const monthKey = store.get('calendarMonth') || today.slice(0, 7)
    const selectedDate = store.get('calendarSelectedDate') || today
    const days = getCalendarDays(monthKey)
    const todosByDate = new Map()
    for (const todo of todos) {
        if (!todosByDate.has(todo.due_date)) todosByDate.set(todo.due_date, [])
        todosByDate.get(todo.due_date).push(todo)
    }

    const wrapper = document.createElement('li')
    wrapper.className = 'scheduled-calendar-wrapper'
    const calendar = document.createElement('section')
    calendar.className = 'scheduled-calendar'
    calendar.setAttribute('aria-label', 'Scheduled calendar')

    const header = document.createElement('div')
    header.className = 'calendar-header'
    const title = document.createElement('h2')
    title.className = 'calendar-month-title'
    const [displayYear, displayMonth] = monthKey.split('-').map(Number)
    title.textContent = new Date(displayYear, displayMonth - 1, 1, 12)
        .toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    // The month label uses a local date; no date-only string is parsed as UTC.
    header.appendChild(title)
    const controls = document.createElement('div')
    controls.className = 'calendar-controls'
    for (const [label, offset] of [['Previous month', -1], ['Next month', 1]]) {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = `calendar-control ${offset < 0 ? 'previous' : 'next'}`
        button.textContent = offset < 0 ? '‹' : '›'
        button.setAttribute('aria-label', label)
        button.addEventListener('click', () => {
            const next = moveMonth(monthKey, offset)
            setMonth(next, `${next}-01`, `.calendar-control.${offset < 0 ? 'previous' : 'next'}`)
        })
        controls.appendChild(button)
    }
    const todayButton = document.createElement('button')
    todayButton.type = 'button'
    todayButton.className = 'calendar-control today-control'
    todayButton.textContent = 'Today'
    todayButton.addEventListener('click', () => setMonth(today.slice(0, 7), today, '.today-control'))
    controls.appendChild(todayButton)
    header.appendChild(controls)
    calendar.appendChild(header)

    const table = document.createElement('table')
    table.className = 'calendar-grid'
    table.setAttribute('aria-label', `${title.textContent} scheduled todos`)
    const thead = table.createTHead()
    const headRow = thead.insertRow()
    for (const weekday of ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']) {
        const th = document.createElement('th')
        th.scope = 'col'
        th.textContent = weekday.slice(0, 3)
        th.setAttribute('aria-label', weekday)
        headRow.appendChild(th)
    }
    const tbody = table.createTBody()
    days.forEach((day, index) => {
        if (index % 7 === 0) tbody.insertRow()
        const cell = tbody.rows[tbody.rows.length - 1].insertCell()
        cell.className = `calendar-day${day.inMonth ? '' : ' outside-month'}${day.key === today ? ' today' : ''}${day.key === selectedDate ? ' selected' : ''}`
        cell.dataset.date = day.key
        const dayButton = document.createElement('button')
        dayButton.type = 'button'
        dayButton.className = 'calendar-day-button'
        dayButton.textContent = String(day.date.getDate())
        const fullDate = day.date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
        dayButton.setAttribute('aria-label', `${fullDate}${day.key === today ? ', today' : ''}${day.inMonth ? '' : ', outside displayed month'}`)
        dayButton.setAttribute('aria-pressed', day.key === selectedDate ? 'true' : 'false')
        dayButton.addEventListener('click', () => {
            if (day.key === selectedDate) return
            setMonth(day.key.slice(0, 7), day.key, `.calendar-day[data-date="${day.key}"] .calendar-day-button`)
        })
        cell.appendChild(dayButton)

        const dayTodos = todosByDate.get(day.key) || []
        if (dayTodos.length > 0) {
            const count = document.createElement('span')
            count.className = 'calendar-day-count'
            count.textContent = String(dayTodos.length)
            count.setAttribute('aria-label', `${dayTodos.length} ${dayTodos.length === 1 ? 'todo' : 'todos'}`)
            cell.appendChild(count)
        }
        const items = document.createElement('div')
        items.className = 'calendar-day-items'
        for (const todo of dayTodos) {
            const button = document.createElement('button')
            button.type = 'button'
            button.className = 'calendar-todo'
            button.textContent = todo.text
            button.setAttribute('aria-label', `Edit ${todo.text}, ${fullDate}`)
            button.addEventListener('click', () => onEditTodo?.(todo.id))
            items.appendChild(button)
        }
        cell.appendChild(items)
    })
    calendar.appendChild(table)

    const monthCount = todos.filter(todo => todo.due_date.startsWith(monthKey)).length
    if (monthCount === 0) {
        const empty = document.createElement('p')
        empty.className = 'calendar-empty'
        empty.textContent = 'No scheduled todos this month.'
        calendar.appendChild(empty)
    }

    const agenda = document.createElement('div')
    agenda.className = 'calendar-agenda'
    const agendaTitle = document.createElement('h3')
    const [year, month, day] = selectedDate.split('-').map(Number)
    agendaTitle.textContent = new Date(year, month - 1, day, 12)
        .toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
    agenda.appendChild(agendaTitle)
    const selectedTodos = todosByDate.get(selectedDate) || []
    if (selectedTodos.length === 0) {
        const empty = document.createElement('p')
        empty.textContent = 'No todos on this day.'
        agenda.appendChild(empty)
    } else {
        for (const todo of selectedTodos) {
            const button = document.createElement('button')
            button.type = 'button'
            button.className = 'calendar-agenda-todo'
            button.textContent = todo.text
            button.setAttribute('aria-label', `Edit ${todo.text}`)
            button.addEventListener('click', () => onEditTodo?.(todo.id))
            agenda.appendChild(button)
        }
    }
    calendar.appendChild(agenda)
    wrapper.appendChild(calendar)
    container.appendChild(wrapper)
}
