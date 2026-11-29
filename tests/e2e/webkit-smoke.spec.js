import { test, expect } from './fixtures.js'
import { unique, addTodo, todoItem, deleteTodo } from './helpers/todos.js'

test('WebKit can create, complete, and restore a todo', async ({ authedPage }) => {
    const name = unique('WebKitSmoke')
    await addTodo(authedPage, name)

    const item = todoItem(authedPage, name)
    await expect(item).toBeVisible()
    await item.locator('.todo-checkbox').check()
    await expect(item).not.toBeAttached()

    await authedPage.locator('.gtd-tab.done').click()
    const doneItem = todoItem(authedPage, name)
    await expect(doneItem).toBeVisible()
    await expect(doneItem.locator('.todo-checkbox')).toBeChecked()

    await doneItem.locator('.todo-checkbox').uncheck()
    await authedPage.locator('.gtd-tab.inbox').click()
    await expect(item).toBeVisible()
    await deleteTodo(authedPage, name)
})

test.describe('narrow viewport', () => {
    test.use({ viewport: { width: 390, height: 844 } })

    test('WebKit keeps navigation and the add action usable', async ({ authedPage }) => {
        await expect(authedPage.locator('.sidebar')).toBeVisible()
        await expect(authedPage.locator('#openAddTodoModal')).toBeVisible()
        await expect(authedPage.locator('#todoList')).toBeAttached()

        const width = await authedPage.locator('.main-content').evaluate(element => element.getBoundingClientRect().width)
        expect(width).toBeLessThanOrEqual(391)

        await authedPage.locator('.gtd-tab.scheduled').click()
        await expect(authedPage.locator('.gtd-tab.scheduled')).toHaveClass(/active/)
    })
})
