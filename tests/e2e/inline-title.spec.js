import { test, expect } from './fixtures.js'

test('rename inline while keeping full editing and other fields available', async ({ authedPage }) => {
    const page = authedPage
    const original = `Inline-${Date.now()}`
    const renamed = `${original}-renamed`
    const dueDate = await page.evaluate(() => {
        const date = new Date()
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    })

    await page.click('#openAddTodoModal')
    await page.fill('#modalTodoInput', original)
    await page.fill('#modalCommentInput', 'Keep this comment')
    await page.fill('#modalDueDateInput', dueDate)
    // Entering a due date selects Scheduled automatically; keep this todo in
    // Inbox so the test covers both Inbox and the virtual Scheduled view.
    await page.selectOption('#modalGtdStatusSelect', 'inbox')
    await page.click('#addTodoForm button[type="submit"]')
    await expect(page.locator('#addTodoModal')).not.toBeVisible()

    let item = page.locator('.todo-item', { hasText: original })
    await expect(item).toBeVisible()
    await item.getByRole('button', { name: 'Edit title' }).click()
    const input = item.getByRole('textbox', { name: 'Todo title' })
    await expect(input).toBeFocused()
    await input.fill('  ')
    await item.getByRole('button', { name: 'Save' }).click()
    await expect(item.getByRole('alert')).toHaveText('Title cannot be empty.')
    await input.fill(renamed)
    await input.press('Enter')

    item = page.locator('.todo-item', { hasText: renamed })
    await expect(item).toBeVisible()
    await item.getByRole('button', { name: 'Edit title' }).click()
    await item.getByRole('textbox', { name: 'Todo title' }).fill('Discard this draft')
    await page.keyboard.press('Escape')
    await expect(item.locator('.todo-text')).toHaveText(renamed)

    await item.locator('.todo-text').click()
    await expect(page.locator('#addTodoModal')).toBeVisible()
    await expect(page.locator('#modalTodoInput')).toHaveValue(renamed)
    await expect(page.locator('#modalCommentInput')).toHaveValue('Keep this comment')
    await expect(page.locator('#modalDueDateInput')).toHaveValue(dueDate)
    await page.keyboard.press('Escape')

    await page.click('.gtd-tab.scheduled')
    item = page.locator('.todo-item', { hasText: renamed })
    await expect(item.getByRole('button', { name: 'Edit title' })).toBeVisible()
    await item.locator('.todo-checkbox').check()
    await page.click('.gtd-tab.done')
    item = page.locator('.todo-item', { hasText: renamed })
    await expect(item.getByRole('button', { name: 'Edit title' })).toBeVisible()
    await item.locator('.delete-btn').click()
    await expect(item).not.toBeAttached()
})
