import { describe, it, expect, beforeEach, vi } from 'vitest'
import { createSupabaseMock } from './helpers/supabase-mock.js'

const mockSupabase = createSupabaseMock()
vi.mock('../../src/core/supabase.js', () => ({ supabase: mockSupabase }))
vi.mock('../../src/services/auth.js', () => ({
    encrypt: vi.fn(text => Promise.resolve(`encrypted:${text}`)),
    decrypt: vi.fn(text => Promise.resolve(text.replace(/^encrypted:/, '')))
}))

const { store } = await import('../../src/core/store.js')
const { encrypt } = await import('../../src/services/auth.js')
const {
    loadChecklistItems, getChecklistItems, addChecklistItem,
    getRecurrenceChecklistSource, createRecurrenceChecklistCopy,
    updateChecklistItem, deleteChecklistItem, removeChecklistItemsForTodos,
    restoreChecklistItems
} = await import('../../src/services/checklist.js')

describe('todo checklist', () => {
    beforeEach(() => {
        store.reset()
        mockSupabase._reset()
        vi.clearAllMocks()
        store.set('currentUser', { id: 'user-1' })
        store.set('todos', [{ id: 12, text: 'Parent', user_id: 'user-1' }])
    })

    it('loads and decrypts checklist items for a session', async () => {
        mockSupabase._queueResult([{ id: 5, todo_id: 12, text: 'encrypted:Step', completed: false, sort_order: 0 }])

        await loadChecklistItems()

        expect(store.get('checklistAvailable')).toBe(true)
        expect(getChecklistItems(12).map(item => item.text)).toEqual(['Step'])
        expect(mockSupabase.from).toHaveBeenCalledWith('todo_checklist_items')
    })

    it('keeps an unmigrated deployment usable', async () => {
        mockSupabase._queueResult(null, { code: 'PGRST205' })

        await expect(loadChecklistItems()).resolves.toEqual([])

        expect(store.get('checklistAvailable')).toBe(false)
        expect(store.get('checklistItems')).toEqual([])
    })

    it('encrypts new items and keeps their creation order', async () => {
        store.set('checklistItems', [{ id: 1, todo_id: 12, text: 'First', completed: false, sort_order: 0 }])
        mockSupabase._queueResult([{ id: 2, todo_id: 12, text: 'encrypted:Second', completed: false, sort_order: 1 }])

        await addChecklistItem(12, ' Second ')

        expect(encrypt).toHaveBeenCalledWith('Second')
        expect(mockSupabase.insert).toHaveBeenCalledWith(expect.objectContaining({
            todo_id: 12, user_id: 'user-1', text: 'encrypted:Second', sort_order: 1
        }))
        expect(getChecklistItems(12).map(item => item.text)).toEqual(['First', 'Second'])
    })

    it('allows checklist items on recurring instances', async () => {
        store.set('todos', [{ id: 12, template_id: 99 }])
        mockSupabase._queueResult([{ id: 6, todo_id: 12, text: 'encrypted:Step', completed: false, sort_order: 0 }])

        await addChecklistItem(12, 'Step')
        expect(getChecklistItems(12)[0].text).toBe('Step')
    })

    it('reads recurrence source rows from the database and decrypts them', async () => {
        mockSupabase._queueResult([
            { text: 'encrypted:Second', sort_order: 1 },
            { text: 'encrypted:First', sort_order: 0 }
        ])

        const items = await getRecurrenceChecklistSource(12)

        expect(items).toEqual([
            { text: 'Second', sort_order: 1 },
            { text: 'First', sort_order: 0 }
        ])
        expect(mockSupabase.eq).toHaveBeenCalledWith('todo_id', 12)
        expect(mockSupabase.eq).toHaveBeenCalledWith('user_id', 'user-1')
        expect(mockSupabase.order).toHaveBeenCalledWith('sort_order', { ascending: true })
    })

    it('encrypts a fresh incomplete copy without changing source rows', async () => {
        const source = [
            { text: 'Step one', sort_order: 0, completed: true, id: 1 },
            { text: 'Step two', sort_order: 1, completed: false, id: 2 }
        ]
        mockSupabase._queueResult([
            { id: 7, todo_id: 13, text: 'encrypted:Step one', completed: false, sort_order: 0 },
            { id: 8, todo_id: 13, text: 'encrypted:Step two', completed: false, sort_order: 1 }
        ])

        const copy = await createRecurrenceChecklistCopy(13, source)

        expect(mockSupabase.insert).toHaveBeenCalledWith([
            { todo_id: 13, user_id: 'user-1', text: 'encrypted:Step one', completed: false, sort_order: 0 },
            { todo_id: 13, user_id: 'user-1', text: 'encrypted:Step two', completed: false, sort_order: 1 }
        ])
        expect(copy.map(item => [item.id, item.text, item.completed])).toEqual([
            [7, 'Step one', false], [8, 'Step two', false]
        ])
        expect(source[0].completed).toBe(true)
        expect(store.get('checklistItems')).toEqual([])
    })

    it('keeps recurrence working without migration 018 and surfaces copy errors', async () => {
        mockSupabase._queueResult(null, { code: 'PGRST205' })
        await expect(getRecurrenceChecklistSource(12)).resolves.toEqual([])
        expect(store.get('checklistAvailable')).toBe(false)

        mockSupabase._queueResult(null, { message: 'insert failed' })
        await expect(createRecurrenceChecklistCopy(13, [{ text: 'Step', sort_order: 0 }]))
            .rejects.toEqual({ message: 'insert failed' })
    })

    it('renames, completes, and deletes an item only after database success', async () => {
        store.set('checklistItems', [{ id: 5, todo_id: 12, text: 'Step', completed: false, sort_order: 0 }])
        mockSupabase._queueResult([{ id: 5 }])
        await updateChecklistItem(5, { text: 'Renamed' })
        mockSupabase._queueResult([{ id: 5 }])
        await updateChecklistItem(5, { completed: true })
        expect(getChecklistItems(12)[0]).toMatchObject({ text: 'Renamed', completed: true })

        mockSupabase._queueResult([{ id: 5 }])
        await deleteChecklistItem(5)
        expect(getChecklistItems(12)).toEqual([])
        expect(mockSupabase.eq).toHaveBeenCalledWith('user_id', 'user-1')
    })

    it('restores encrypted checklist items under a new parent after undo', async () => {
        store.set('checklistItems', [{ id: 5, todo_id: 12, text: 'Step', completed: true, sort_order: 0 }])
        const removed = removeChecklistItemsForTodos([12])
        expect(getChecklistItems(12)).toEqual([])
        mockSupabase._queueResult([{ id: 7, todo_id: 13, text: 'encrypted:Step', completed: true, sort_order: 0 }])

        await restoreChecklistItems(13, removed)

        expect(mockSupabase.insert).toHaveBeenCalledWith([expect.objectContaining({
            todo_id: 13, user_id: 'user-1', text: 'encrypted:Step', completed: true
        })])
        expect(getChecklistItems(13).map(item => item.text)).toEqual(['Step'])
    })
})
