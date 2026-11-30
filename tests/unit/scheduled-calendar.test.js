// @vitest-environment jsdom
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../src/services/todos.js', () => ({
    getGtdCount: vi.fn(() => 0),
    updateTodoGtdStatus: vi.fn()
}))
vi.mock('../../src/services/navigation.js', () => ({ pushNavigationState: vi.fn() }))

import { store } from '../../src/core/store.js'
import { getFilteredTodos } from '../../src/services/todos-filters.js'
import { getCalendarDays, renderScheduledCalendar } from '../../src/ui/ScheduledCalendar.js'
import { updateGtdStatusHeader } from '../../src/ui/GtdList.js'

const todo = (id, text, dueDate, extra = {}) => ({
    id, text, due_date: dueDate, gtd_status: 'scheduled', ...extra
})

function calendarHeader() {
    const header = document.createElement('div')
    header.innerHTML = '<span class="gtd-status-header-icon"></span><span class="gtd-status-header-name"></span>'
    document.body.appendChild(header)
    return header
}

describe('Scheduled calendar', () => {
    beforeEach(() => {
        store.reset()
        store.set('selectedGtdStatus', 'scheduled')
        store.set('calendarMonth', '2025-03')
        store.set('calendarSelectedDate', '2025-03-09')
        vi.useFakeTimers()
        vi.setSystemTime(new Date(2025, 2, 9, 12))
        document.body.innerHTML = '<ul id="todoList"></ul>'
    })

    afterEach(() => {
        vi.useRealTimers()
    })

    it('builds local dates across month, year, leap-day, and DST boundaries', () => {
        const march = getCalendarDays('2025-03')
        expect(march[0].key).toBe('2025-02-23')
        expect(march.at(-1).key).toBe('2025-04-05')
        expect(march.map(day => day.key)).toContain('2025-03-09')
        expect(getCalendarDays('2024-02').map(day => day.key)).toContain('2024-02-29')
        const december = getCalendarDays('2025-12')
        expect(december.map(day => day.key)).toContain('2026-01-01')
    })

    it('renders the same filtered scheduled instances and opens their editor', () => {
        store.set('selectedCategoryIds', new Set(['work']))
        store.set('todos', [
            todo('a', 'Recurring instance', '2025-03-09', { category_id: 'work', template_id: 'template' }),
            todo('b', 'Other category', '2025-03-09', { category_id: 'home' }),
            todo('c', 'Done item', '2025-03-09', { category_id: 'work', gtd_status: 'done' }),
            todo('d', 'Undated item', null, { category_id: 'work' })
        ])
        const open = vi.fn()
        renderScheduledCalendar(document.querySelector('#todoList'), getFilteredTodos(), open)

        const task = document.querySelector('.calendar-day[data-date="2025-03-09"] .calendar-todo')
        expect(task.textContent).toBe('Recurring instance')
        expect(document.querySelectorAll('.calendar-todo')).toHaveLength(1)
        expect(document.querySelector('.calendar-day.today')).not.toBeNull()
        expect(task.getAttribute('aria-label')).toContain('Sunday, March 9, 2025')
        task.click()
        expect(open).toHaveBeenCalledWith('a')
    })

    it('navigates months and selects a date with keyboard-operable buttons', () => {
        const container = document.querySelector('#todoList')
        const rerender = () => {
            container.innerHTML = ''
            renderScheduledCalendar(container, [], vi.fn())
        }
        store.subscribe('calendarMonth', rerender)
        store.subscribe('calendarSelectedDate', rerender)
        rerender()

        document.querySelector('.calendar-control.previous').click()
        expect(store.get('calendarMonth')).toBe('2025-02')
        expect(document.querySelector('.calendar-month-title').textContent).toBe('February 2025')
        expect(document.activeElement.getAttribute('aria-label')).toBe('Previous month')

        document.querySelector('.calendar-day[data-date="2025-02-20"] button').click()
        expect(store.get('calendarSelectedDate')).toBe('2025-02-20')
        expect(document.activeElement.getAttribute('aria-pressed')).toBe('true')

        document.querySelector('.today-control').click()
        expect(store.get('calendarMonth')).toBe('2025-03')
        expect(store.get('calendarSelectedDate')).toBe('2025-03-09')
        expect(document.querySelector('.calendar-empty').textContent).toContain('No scheduled todos')

        store.set('calendarMonth', '2025-12')
        document.querySelector('.calendar-control.next').click()
        expect(store.get('calendarMonth')).toBe('2026-01')
    })

    it('switches from the default list to the current month calendar and back', () => {
        const header = calendarHeader()
        updateGtdStatusHeader(header)
        expect(header.querySelector('.scheduled-view-button.active').textContent).toBe('List')
        header.querySelector('.scheduled-view-button:last-child').click()
        expect(store.get('scheduledView')).toBe('calendar')
        expect(store.get('calendarMonth')).toBe('2025-03')
        updateGtdStatusHeader(header)
        expect(header.querySelector('.scheduled-view-button.active').textContent).toBe('Calendar')
        header.querySelector('.scheduled-view-button:first-child').click()
        expect(store.get('scheduledView')).toBe('list')
        expect(document.activeElement.dataset.view).toBe('list')
    })
})
