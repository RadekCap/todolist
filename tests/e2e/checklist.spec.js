import { test, expect } from './fixtures.js'
import { unique, addTodo, todoItem, deleteTodo, waitForApp } from './helpers/todos.js'
import { SUPABASE_URL, SUPABASE_KEY } from './helpers/supabase-config.js'

async function getAccessToken(page) {
    return page.evaluate(() => {
        const key = Object.keys(localStorage).find(item => item.startsWith('sb-') && item.endsWith('-auth-token'))
        const session = JSON.parse(localStorage.getItem(key))
        return session?.access_token || session?.currentSession?.access_token
    })
}

async function fetchItems(page, todoId) {
    const token = await getAccessToken(page)
    const response = await fetch(`${SUPABASE_URL}/rest/v1/todo_checklist_items?todo_id=eq.${todoId}&select=*`, {
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` }
    })
    expect(response.ok).toBe(true)
    return response.json()
}

test.describe('Todo checklist', () => {
    test('modifier clicks on the checklist toggle select the parent todo', async ({ authedPage }) => {
        const parentName = unique('ChecklistSelection')
        await addTodo(authedPage, parentName)

        const parent = todoItem(authedPage, parentName)
        const toggle = parent.locator('.todo-checklist-toggle')
        await toggle.click({ modifiers: ['Control'] })
        await expect(parent).toHaveClass(/selected/)
        await expect(toggle).toHaveAttribute('aria-expanded', 'false')

        await authedPage.click('#clearSelectionBtn')
        await parent.click({ modifiers: ['Control'] })
        await expect(parent).toHaveClass(/selected/)
        await expect(toggle).toHaveAttribute('aria-expanded', 'false')

        await authedPage.click('#clearSelectionBtn')
        await toggle.click({ modifiers: ['Shift'] })
        await expect(parent).toHaveClass(/selected/)
        await expect(toggle).toHaveAttribute('aria-expanded', 'false')

        await authedPage.click('#clearSelectionBtn')
        await deleteTodo(authedPage, parentName)
    })

    test('adds, renames, completes, and preserves ordered items after reload', async ({ authedPage }) => {
        const parentName = unique('Checklist')
        const first = unique('First')
        const second = unique('Second')
        await addTodo(authedPage, parentName)

        const parent = todoItem(authedPage, parentName)
        await expect(parent.locator('.todo-checklist-toggle')).toBeVisible()
        await parent.locator('.todo-checklist-toggle').focus()
        await parent.locator('.todo-checklist-toggle').press('Enter')
        await expect(parent.locator('.todo-checklist-toggle')).toHaveAttribute('aria-expanded', 'true')
        const input = parent.locator('.todo-checklist-add-input')
        await input.fill(first)
        await input.press('Enter')
        await expect(parent.locator('.todo-checklist-item')).toHaveCount(1)
        await input.fill(second)
        await input.press('Enter')
        await expect(parent.locator('.todo-checklist-item')).toHaveCount(2)

        const items = parent.locator('.todo-checklist-item')
        await items.nth(0).locator('.todo-checklist-checkbox').check()
        await expect(parent.locator('.todo-checklist-toggle')).toContainText('1/2')
        await items.nth(1).locator('.todo-checklist-edit').click()
        await items.nth(1).locator('.todo-checklist-rename-input').fill(`${second}-renamed`)
        await items.nth(1).locator('.todo-checklist-rename-input').press('Enter')
        await expect(items.nth(1).locator('.todo-checklist-text')).toHaveText(`${second}-renamed`)

        const parentId = await parent.getAttribute('data-todo-id')
        const stored = await fetchItems(authedPage, parentId)
        expect(stored).toHaveLength(2)
        expect(stored[0].text).not.toBe(first)
        expect(stored[0].text).not.toContain(first)

        await authedPage.reload()
        await waitForApp(authedPage)
        await parent.locator('.todo-checklist-toggle').click()
        await expect(parent.locator('.todo-checklist-toggle')).toContainText('1/2')
        await expect(items.nth(0).locator('.todo-checklist-text')).toHaveText(first)
        await expect(items.nth(1).locator('.todo-checklist-text')).toHaveText(`${second}-renamed`)
        await expect(items.nth(0).locator('.todo-checklist-checkbox')).toBeChecked()

        // Checklist items never appear as separate search results.
        await authedPage.fill('#searchInput', `${second}-renamed`)
        await expect(parent).not.toBeAttached()
        await authedPage.fill('#searchInput', '')

        await items.nth(0).locator('.todo-checklist-checkbox').uncheck()
        await expect(parent.locator('.todo-checklist-toggle')).toContainText('0/2')
        await items.nth(1).locator('.todo-checklist-delete').click()
        await expect(parent.locator('.todo-checklist-item')).toHaveCount(1)
        await parent.locator('.todo-checkbox').check()
        await authedPage.click('.gtd-tab.done')
        await expect(parent.locator('.todo-checklist-toggle')).toContainText('0/1')
        await parent.locator('.todo-checkbox').uncheck()
        await authedPage.click('.gtd-tab.inbox')
        await deleteTodo(authedPage, parentName)
    })

    test('parent deletion cascades and Undo restores its checklist', async ({ authedPage }) => {
        const parentName = unique('ChecklistUndo')
        const childName = unique('Child')
        await addTodo(authedPage, parentName)
        const parent = todoItem(authedPage, parentName)
        await parent.locator('.todo-checklist-toggle').click()
        await parent.locator('.todo-checklist-add-input').fill(childName)
        await parent.locator('.todo-checklist-add-input').press('Enter')
        await expect(parent.locator('.todo-checklist-item')).toHaveCount(1)
        const oldId = await parent.getAttribute('data-todo-id')

        await deleteTodo(authedPage, parentName)
        expect(await fetchItems(authedPage, oldId)).toEqual([])
        await authedPage.keyboard.press('Control+z')
        await expect(parent).toBeVisible({ timeout: 10000 })
        await parent.locator('.todo-checklist-toggle').click()
        await expect(parent.locator('.todo-checklist-text')).toHaveText(childName)

        await deleteTodo(authedPage, parentName)
    })

    test('another user cannot read items or attach an item to the parent', async ({ authedPage }) => {
        test.skip(!process.env.SUPABASE_SERVICE_ROLE_KEY || !SUPABASE_URL.includes('127.0.0.1'), 'Requires local Supabase admin key')

        const parentName = unique('ChecklistOwner')
        await addTodo(authedPage, parentName)
        const parent = todoItem(authedPage, parentName)
        await parent.locator('.todo-checklist-toggle').click()
        await parent.locator('.todo-checklist-add-input').fill('Private step')
        await parent.locator('.todo-checklist-add-input').press('Enter')
        await expect(parent.locator('.todo-checklist-item')).toHaveCount(1)
        const parentId = await parent.getAttribute('data-todo-id')
        const [item] = await fetchItems(authedPage, parentId)

        const email = `${unique('checklist').toLowerCase()}@e2e.local`
        const password = 'testpass123'
        const adminResponse = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
            method: 'POST',
            headers: {
                apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
                Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email, password, email_confirm: true })
        })
        expect(adminResponse.ok).toBe(true)
        const otherUser = await adminResponse.json()
        const loginResponse = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
            method: 'POST',
            headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        })
        expect(loginResponse.ok).toBe(true)
        const { access_token: otherToken } = await loginResponse.json()
        const otherHeaders = { apikey: SUPABASE_KEY, Authorization: `Bearer ${otherToken}` }

        const readResponse = await fetch(`${SUPABASE_URL}/rest/v1/todo_checklist_items?id=eq.${item.id}&select=*`, { headers: otherHeaders })
        expect(readResponse.ok).toBe(true)
        expect(await readResponse.json()).toEqual([])

        const writeResponse = await fetch(`${SUPABASE_URL}/rest/v1/todo_checklist_items`, {
            method: 'POST',
            headers: { ...otherHeaders, 'Content-Type': 'application/json' },
            body: JSON.stringify({ todo_id: parentId, user_id: otherUser.id, text: 'Invalid link' })
        })
        expect(writeResponse.ok).toBe(false)

        await deleteTodo(authedPage, parentName)
    })
})
