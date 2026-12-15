import { test, expect } from './fixtures.js'

test('Scheduled calendar opens todos and remains usable on mobile', async ({ authedPage }) => {
    const page = authedPage
    const name = `Calendar-${Date.now()}`
    const today = await page.evaluate(() => {
        const date = new Date()
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    })

    await page.click('#openAddTodoModal')
    await page.fill('#modalTodoInput', name)
    await page.fill('#modalDueDateInput', today)
    await page.click('#addTodoForm button[type="submit"]')
    await expect(page.locator('#addTodoModal')).not.toBeVisible()

    await page.click('.gtd-tab.scheduled')
    await expect(page.locator('.todo-item', { hasText: name })).toBeVisible()
    await page.getByRole('button', { name: 'Calendar', exact: true }).click()
    const cell = page.locator(`.calendar-day[data-date="${today}"]`)
    await expect(cell.locator('.calendar-todo', { hasText: name })).toBeVisible()
    await cell.locator('.calendar-todo', { hasText: name }).click()
    await expect(page.locator('#addTodoModal')).toBeVisible()
    await expect(page.locator('#modalTodoInput')).toHaveValue(name)
    await page.keyboard.press('Escape')

    await page.setViewportSize({ width: 375, height: 812 })
    await expect(page.locator('.calendar-agenda')).toBeVisible()
    await expect(page.locator('.calendar-agenda-todo', { hasText: name })).toBeVisible()
    const gridFits = await page.locator('.calendar-grid').evaluate(grid => {
        const bounds = grid.getBoundingClientRect()
        return bounds.left >= -1 && bounds.right <= window.innerWidth + 1
    })
    expect(gridFits).toBe(true)

    await page.getByRole('button', { name: 'List', exact: true }).click()
    const item = page.locator('.todo-item', { hasText: name })
    await expect(item).toBeVisible()
    await item.locator('.delete-btn').click()
    await expect(item).not.toBeAttached()
})
