import { supabase } from '../core/supabase.js'
import { store } from '../core/store.js'
import { encrypt, decrypt } from './auth.js'

const TABLE = 'todo_checklist_items'

export function getChecklistItems(todoId) {
    return store.get('checklistItems')
        .filter(item => String(item.todo_id) === String(todoId))
        .sort((a, b) => a.sort_order - b.sort_order || Number(a.id) - Number(b.id))
}

/** Read the source occurrence from the database so recurrence catch-up does not
 * depend on whether the session's checklist load has finished. */
export async function getRecurrenceChecklistSource(todoId) {
    if (todoId == null) return []

    const { data, error } = await supabase.from(TABLE)
        .select('text, sort_order')
        .eq('todo_id', todoId)
        .eq('user_id', store.get('currentUser').id)
        .order('sort_order', { ascending: true })
        .order('id', { ascending: true })

    if (error) {
        if (error.code === 'PGRST205' || error.code === '42P01') {
            store.set('checklistAvailable', false)
            return []
        }
        throw error
    }
    return Promise.all(data.map(async item => ({
        text: await decrypt(item.text),
        sort_order: item.sort_order
    })))
}

/** Insert a fresh, incomplete copy without publishing it to the local store.
 * The caller publishes it after the whole recurrence generation succeeds. */
export async function createRecurrenceChecklistCopy(todoId, sourceItems) {
    if (!sourceItems.length) return []
    const values = await Promise.all(sourceItems.map(async item => ({
        todo_id: todoId,
        user_id: store.get('currentUser').id,
        text: await encrypt(item.text),
        completed: false,
        sort_order: item.sort_order
    })))
    const { data, error } = await supabase.from(TABLE).insert(values).select()
    if (error) throw error
    if (data?.length !== values.length) throw new Error('Checklist copy was incomplete')
    return Promise.all(data.map(async item => ({ ...item, text: await decrypt(item.text) })))
}

export async function loadChecklistItems() {
    const pageSize = 1000
    const rows = []

    for (let offset = 0; ; offset += pageSize) {
        const { data, error } = await supabase
            .from(TABLE)
            .select('*')
            .order('id', { ascending: true })
            .range(offset, offset + pageSize - 1)

        if (error) {
            // Existing deployments remain usable until migration 018 is applied.
            if (error.code === 'PGRST205' || error.code === '42P01') {
                store.set('checklistAvailable', false)
                store.set('checklistItems', [])
                return []
            }
            throw error
        }

        rows.push(...data)
        if (data.length < pageSize) break
    }

    const items = await Promise.all(rows.map(async item => ({
        ...item,
        text: await decrypt(item.text)
    })))
    store.set('checklistAvailable', true)
    store.set('checklistItems', items)
    return items
}

export async function addChecklistItem(todoId, text) {
    const parent = store.get('todos').find(todo => String(todo.id) === String(todoId))
    if (!parent || parent.is_template) {
        throw new Error('Checklist items require a visible todo')
    }

    const trimmed = text.trim()
    if (!trimmed) throw new Error('Checklist item text is required')

    const siblings = getChecklistItems(todoId)
    const sortOrder = siblings.reduce((max, item) => Math.max(max, item.sort_order), -1) + 1
    const { data, error } = await supabase.from(TABLE).insert({
        todo_id: parent.id,
        user_id: store.get('currentUser').id,
        text: await encrypt(trimmed),
        completed: false,
        sort_order: sortOrder
    }).select()
    if (error) throw error

    const item = { ...data[0], text: trimmed }
    store.set('checklistItems', [...store.get('checklistItems'), item])
    return item
}

export async function updateChecklistItem(itemId, changes) {
    const item = store.get('checklistItems').find(row => String(row.id) === String(itemId))
    if (!item) throw new Error('Checklist item not found')

    const values = {}
    if (changes.text !== undefined) {
        const text = changes.text.trim()
        if (!text) throw new Error('Checklist item text is required')
        values.text = await encrypt(text)
    }
    if (changes.completed !== undefined) values.completed = Boolean(changes.completed)
    if (Object.keys(values).length === 0) return item

    const { data, error } = await supabase.from(TABLE)
        .update(values)
        .eq('id', item.id)
        .eq('user_id', store.get('currentUser').id)
        .select('id')
    if (error) throw error
    if (!data?.length) throw new Error('Checklist item was not updated')

    const updated = {
        ...item,
        ...(changes.text !== undefined ? { text: changes.text.trim() } : {}),
        ...(changes.completed !== undefined ? { completed: Boolean(changes.completed) } : {})
    }
    store.set('checklistItems', store.get('checklistItems').map(row => row.id === item.id ? updated : row))
    return updated
}

export async function deleteChecklistItem(itemId) {
    const item = store.get('checklistItems').find(row => String(row.id) === String(itemId))
    if (!item) throw new Error('Checklist item not found')

    const { data, error } = await supabase.from(TABLE)
        .delete()
        .eq('id', item.id)
        .eq('user_id', store.get('currentUser').id)
        .select('id')
    if (error) throw error
    if (!data?.length) throw new Error('Checklist item was not deleted')

    store.set('checklistItems', store.get('checklistItems').filter(row => row.id !== item.id))
}

export function removeChecklistItemsForTodos(todoIds) {
    const ids = new Set(todoIds.map(String))
    const removed = store.get('checklistItems').filter(item => ids.has(String(item.todo_id)))
    if (removed.length) {
        store.set('checklistItems', store.get('checklistItems').filter(item => !ids.has(String(item.todo_id))))
    }
    return removed
}

export async function restoreChecklistItems(todoId, items) {
    if (!items.length) return []
    const values = await Promise.all(items.map(async item => ({
        todo_id: todoId,
        user_id: store.get('currentUser').id,
        text: await encrypt(item.text),
        completed: item.completed,
        sort_order: item.sort_order
    })))
    const { data, error } = await supabase.from(TABLE).insert(values).select()
    if (error) throw error
    const restored = await Promise.all(data.map(async item => ({ ...item, text: await decrypt(item.text) })))
    store.set('checklistItems', [...store.get('checklistItems'), ...restored])
    return restored
}
