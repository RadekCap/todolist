// TodoList Application - Modular Entry Point
// This file serves as the orchestrator, importing and coordinating all modules

import { supabase } from './src/core/supabase.js'
import { store } from './src/core/store.js'
import { events, Events } from './src/core/events.js'
import { escapeHtml, validateColor } from './src/utils/security.js'
import { CryptoUtils, isEncrypted } from './src/utils/crypto.js'

// Services
import {
    login, signup, logout, unlock, lock, getSession, getStoredPassword,
    onAuthStateChange, initializeEncryption, encrypt, decrypt
} from './src/services/auth.js'
import {
    initTheme, loadThemeFromDatabase, changeTheme, applyTheme,
    initDensity, loadDensityFromDatabase, changeDensity,
    loadUserSettings, saveUserSettings,
    loadNotificationSettings, saveNotificationSettings
} from './src/services/settings.js'
import { loadTodos, addTodo, toggleTodo, deleteTodo, getGtdCount, clearTodoSelection, bulkDeleteTodos } from './src/services/todos.js'
import { loadChecklistItems } from './src/services/checklist.js'
import { performUndo, clearUndoStack } from './src/services/undo.js'
import { loadProjects, addProject, deleteProject, selectProject } from './src/services/projects.js'
import { loadProjectTemplates, addProjectTemplate } from './src/services/project-templates.js'
import { loadAreas, addArea, selectArea, selectAreaByShortcut, restoreSelectedArea } from './src/services/areas.js'
import { loadCategories } from './src/services/categories.js'
import { loadContexts } from './src/services/contexts.js'
import { loadPriorities } from './src/services/priorities.js'
import { initNavigation } from './src/services/navigation.js'

// UI Components
import { renderTodos } from './src/ui/TodoList.js'
import { renderProjects, updateProjectSelect, renderManageProjectsList } from './src/ui/ProjectList.js'
import { renderTemplatesList } from './src/ui/TemplateList.js'
import { renderGtdTabBar, updateGtdStatusHeader, selectGtdStatus, selectGtdStatusByShortcut } from './src/ui/GtdList.js'
import { renderAreasDropdown, updateAreasLabel, updateAreaHeader, renderManageAreasList } from './src/ui/AreasDropdown.js'
import { TodoModal } from './src/ui/modals/TodoModal.js'
import { ImportModal } from './src/ui/modals/ImportModal.js'
import { ExportModal } from './src/ui/modals/ExportModal.js'
import { GtdGuideModal } from './src/ui/modals/GtdGuideModal.js'
import { initSelectionBar, updateSelectionBarProjectSelect, updateSelectionBarPrioritySelect } from './src/ui/SelectionBar.js'
import { initToast } from './src/ui/Toast.js'
import { ModalManager } from './src/ui/ModalManager.js'
import { MarqueeSelect } from './src/ui/MarqueeSelect.js'

// Application version
const APP_VERSION = '2.3.5'

class TodoApp {
    constructor() {
        // Get DOM elements
        this.loadingScreen = document.getElementById('loadingScreen')
        this.mainContainer = document.getElementById('mainContainer')
        this.authContainer = document.getElementById('authContainer')
        this.appContainer = document.getElementById('appContainer')
        this.authMessage = document.getElementById('authMessage')
        this.loginForm = document.getElementById('loginForm')
        this.signupForm = document.getElementById('signupForm')
        this.toolbarUsername = document.getElementById('toolbarUsername')
        this.toolbarUserMenu = document.getElementById('toolbarUserMenu')
        this.toolbarUserBtn = document.getElementById('toolbarUserBtn')
        this.settingsBtn = document.getElementById('settingsBtn')
        this.keyboardShortcutsBtn = document.getElementById('keyboardShortcutsBtn')
        this.gtdGuideBtn = document.getElementById('gtdGuideBtn')
        this.refreshBtn = document.getElementById('refreshBtn')
        this.lockBtn = document.getElementById('lockBtn')
        this.logoutBtn = document.getElementById('logoutBtn')
        this.settingsModal = document.getElementById('settingsModal')
        this.closeSettingsModalBtn = document.getElementById('closeSettingsModal')
        this.cancelSettingsModalBtn = document.getElementById('cancelSettingsModal')
        this.settingsForm = document.getElementById('settingsForm')
        this.usernameInput = document.getElementById('usernameInput')
        this.saveSettingsBtn = document.getElementById('saveSettingsBtn')
        this.migrateDataBtn = document.getElementById('migrateDataBtn')
        this.migrateStatus = document.getElementById('migrateStatus')
        this.emailNotificationsEnabled = document.getElementById('emailNotificationsEnabled')
        this.notificationSettingsDetails = document.getElementById('notificationSettingsDetails')
        this.notificationTime = document.getElementById('notificationTime')
        this.timezoneSelect = document.getElementById('timezoneSelect')
        this.todoList = document.getElementById('todoList')
        this.projectList = document.getElementById('projectList')
        this.newProjectInput = document.getElementById('newProjectInput')
        this.addProjectBtn = document.getElementById('addProjectBtn')
        this.projectsSection = document.getElementById('projectsSection')
        this.gtdTabBar = document.getElementById('gtdTabBar')
        this.gtdStatusHeader = document.getElementById('gtdStatusHeader')
        this.deleteAllDoneBtn = document.getElementById('deleteAllDoneBtn')
        this.exportBtn = document.getElementById('exportBtn')
        this.searchInput = document.getElementById('searchInput')
        this.versionNumberEl = document.getElementById('versionNumber')
        this.themeSelect = document.getElementById('themeSelect')
        this.densitySelect = document.getElementById('densitySelect')
        this.unlockModal = document.getElementById('unlockModal')
        this.unlockForm = document.getElementById('unlockForm')
        this.unlockPassword = document.getElementById('unlockPassword')
        this.unlockEmail = document.getElementById('unlockEmail')
        this.unlockError = document.getElementById('unlockError')
        this.unlockBtn = document.getElementById('unlockBtn')
        this.unlockLogoutBtn = document.getElementById('unlockLogoutBtn')
        this.sidebar = document.querySelector('.sidebar')
        this.sidebarResizeHandle = document.getElementById('sidebarResizeHandle')
        this.mainContent = document.querySelector('.main-content')

        // Areas UI elements
        this.toolbarAreasMenu = document.getElementById('toolbarAreasMenu')
        this.toolbarAreasBtn = document.getElementById('toolbarAreasBtn')
        this.toolbarAreasLabel = document.getElementById('toolbarAreasLabel')
        this.toolbarAreasDropdown = document.getElementById('toolbarAreasDropdown')
        this.areaListContainer = document.getElementById('areaListContainer')
        this.areaListDivider = document.getElementById('areaListDivider')
        this.addAreaBtn = document.getElementById('addAreaBtn')
        this.manageAreasBtn = document.getElementById('manageAreasBtn')
        this.manageAreasModal = document.getElementById('manageAreasModal')
        this.closeManageAreasModalBtn = document.getElementById('closeManageAreasModal')
        this.closeManageAreasModalBtn2 = document.getElementById('closeManageAreasModalBtn')
        this.newAreaInput = document.getElementById('newAreaInput')
        this.addNewAreaBtn = document.getElementById('addNewAreaBtn')
        this.manageAreasList = document.getElementById('manageAreasList')
        this.areaHeader = document.getElementById('areaHeader')

        // Manage Projects modal elements
        this.manageProjectsBtn = document.getElementById('manageProjectsBtn')
        this.manageProjectsModal = document.getElementById('manageProjectsModal')
        this.closeManageProjectsModalBtn = document.getElementById('closeManageProjectsModal')
        this.closeManageProjectsModalBtn2 = document.getElementById('closeManageProjectsModalBtn')
        this.newProjectModalInput = document.getElementById('newProjectModalInput')
        this.addNewProjectBtn = document.getElementById('addNewProjectBtn')
        this.manageProjectsList = document.getElementById('manageProjectsList')

        // Manage Templates modal elements
        this.manageTemplatesBtn = document.getElementById('manageTemplatesBtn')
        this.manageTemplatesModal = document.getElementById('manageTemplatesModal')
        this.closeManageTemplatesModalBtn = document.getElementById('closeManageTemplatesModal')
        this.closeManageTemplatesModalBtn2 = document.getElementById('closeManageTemplatesModalBtn')
        this.newTemplateInput = document.getElementById('newTemplateInput')
        this.addTemplateBtn = document.getElementById('addTemplateBtn')
        this.templatesList = document.getElementById('templatesList')

        // Keyboard shortcuts modal elements
        this.keyboardShortcutsModal = document.getElementById('keyboardShortcutsModal')
        this.closeKeyboardShortcutsModalBtn = document.getElementById('closeKeyboardShortcutsModal')
        this.closeKeyboardShortcutsModalBtn2 = document.getElementById('closeKeyboardShortcutsModalBtn')

        // GTD Guide modal
        this.gtdGuideModal = new GtdGuideModal({
            modal: document.getElementById('gtdGuideModal'),
            closeBtn: document.getElementById('closeGtdGuideModal'),
            cancelBtn: document.getElementById('closeGtdGuideModalBtn'),
            contentContainer: document.getElementById('gtdGuideContent')
        })

        // Selection bar elements
        this.selectionBar = document.getElementById('selectionBar')
        this.selectionCount = document.getElementById('selectionCount')
        this.selectAllBtn = document.getElementById('selectAllBtn')
        this.clearSelectionBtn = document.getElementById('clearSelectionBtn')
        this.deleteSelectedBtn = document.getElementById('deleteSelectedBtn')
        this.completeSelectedBtn = document.getElementById('completeSelectedBtn')
        this.selectionGtdStatusSelect = document.getElementById('selectionGtdStatusSelect')
        this.selectionProjectSelect = document.getElementById('selectionProjectSelect')
        this.selectionPrioritySelect = document.getElementById('selectionPrioritySelect')

        this.marqueeSelect = null

        // Initialize TodoModal
        this.todoModal = new TodoModal({
            modal: document.getElementById('addTodoModal'),
            form: document.getElementById('addTodoForm'),
            todoInput: document.getElementById('modalTodoInput'),
            categorySelect: document.getElementById('modalCategorySelect'),
            projectSelect: document.getElementById('modalProjectSelect'),
            prioritySelect: document.getElementById('modalPrioritySelect'),
            gtdStatusSelect: document.getElementById('modalGtdStatusSelect'),
            contextSelect: document.getElementById('modalContextSelect'),
            dueDateInput: document.getElementById('modalDueDateInput'),
            commentInput: document.getElementById('modalCommentInput'),
            priorityToggle: document.getElementById('modalPriorityToggle'),
            addBtn: document.getElementById('modalAddBtn'),
            title: document.getElementById('modalTitle'),
            closeBtn: document.getElementById('closeModal'),
            cancelBtn: document.getElementById('cancelModal'),
            openBtn: document.getElementById('openAddTodoModal')
        })

        // Set callback for when modal closes
        this.todoModal.onCloseCallback = () => this.render()

        // Initialize ImportModal
        this.importModal = new ImportModal({
            modal: document.getElementById('importModal'),
            form: document.getElementById('importForm'),
            textarea: document.getElementById('importTextarea'),
            projectSelect: document.getElementById('importProjectSelect'),
            categorySelect: document.getElementById('importCategorySelect'),
            contextSelect: document.getElementById('importContextSelect'),
            prioritySelect: document.getElementById('importPrioritySelect'),
            gtdStatusSelect: document.getElementById('importGtdStatusSelect'),
            dueDateInput: document.getElementById('importDueDateInput'),
            importBtn: document.getElementById('importBtn'),
            closeBtn: document.getElementById('closeImportModal'),
            cancelBtn: document.getElementById('cancelImportModal'),
            openBtn: document.getElementById('openImportModal')
        })

        // Initialize ExportModal
        this.exportModal = new ExportModal({
            modal: document.getElementById('exportModal'),
            formatSelect: document.getElementById('exportFormatSelect'),
            confirmBtn: document.getElementById('confirmExportBtn'),
            closeBtn: document.getElementById('closeExportModal'),
            cancelBtn: document.getElementById('cancelExportModal')
        })

        // Initialize ModalManager for simple modals
        this.modalManager = new ModalManager()

        this.modalManager.register('settings', {
            element: this.settingsModal,
            closeButtons: [this.closeSettingsModalBtn, this.cancelSettingsModalBtn],
            focusOnOpen: this.usernameInput,
            onOpen: () => this.loadSettingsModalData(),
            onClose: () => {
                this.usernameInput.value = ''
                this.emailNotificationsEnabled.checked = false
                this.notificationSettingsDetails.style.display = 'none'
                if (this.settingsBtn) this.settingsBtn.focus()
            }
        })

        this.modalManager.register('manageAreas', {
            element: this.manageAreasModal,
            closeButtons: [this.closeManageAreasModalBtn, this.closeManageAreasModalBtn2],
            focusOnOpen: this.newAreaInput,
            onOpen: () => renderManageAreasList(this.manageAreasList),
            onClose: () => { this.newAreaInput.value = '' }
        })

        this.modalManager.register('manageProjects', {
            element: this.manageProjectsModal,
            closeButtons: [this.closeManageProjectsModalBtn, this.closeManageProjectsModalBtn2],
            focusOnOpen: this.newProjectModalInput,
            onOpen: () => renderManageProjectsList(this.manageProjectsList),
            onClose: () => { this.newProjectModalInput.value = '' }
        })

        this.modalManager.register('manageTemplates', {
            element: this.manageTemplatesModal,
            closeButtons: [this.closeManageTemplatesModalBtn, this.closeManageTemplatesModalBtn2],
            focusOnOpen: this.newTemplateInput,
            onOpen: () => renderTemplatesList(this.templatesList),
            onClose: () => { this.newTemplateInput.value = '' }
        })

        this.modalManager.register('keyboardShortcuts', {
            element: this.keyboardShortcutsModal,
            closeButtons: [this.closeKeyboardShortcutsModalBtn, this.closeKeyboardShortcutsModalBtn2]
        })

        // Track externally-managed modals for isAnyOpen()
        this.modalManager.track(this.todoModal.modal)
        this.modalManager.track(this.unlockModal)
        this.modalManager.track(this.gtdGuideModal.modal)
        this.modalManager.track(this.exportModal.modal)
        this.modalManager.track(this.importModal.modal)

        // AbortController for document-level listeners (cleaned up on sign-out)
        this.globalAbortController = new AbortController()

        // Guard against spurious SIGNED_OUT events during active auth operations
        // (e.g., session rotation during signInWithPassword, background token refresh failures)
        this._suppressSignOut = false

        this.initAuth()
        this.initEventListeners()
        this.initSelectionBar()
        initToast()
        this.setVersion()
        initTheme(this.themeSelect)
        initDensity(this.densitySelect)
        this.subscribeToEvents()
    }

    initSelectionBar() {
        initSelectionBar({
            selectionBar: this.selectionBar,
            selectionCount: this.selectionCount,
            selectAllBtn: this.selectAllBtn,
            clearSelectionBtn: this.clearSelectionBtn,
            deleteSelectedBtn: this.deleteSelectedBtn,
            completeSelectedBtn: this.completeSelectedBtn,
            gtdStatusSelect: this.selectionGtdStatusSelect,
            projectSelect: this.selectionProjectSelect,
            prioritySelect: this.selectionPrioritySelect
        })
    }

    setVersion() {
        if (this.versionNumberEl) {
            this.versionNumberEl.textContent = APP_VERSION
        }
    }

    subscribeToEvents() {
        // Subscribe to store changes and re-render
        store.subscribe('selectedGtdStatus', () => {
            clearTodoSelection() // Clear selection when switching views
            this.render()
        })
        store.subscribe('scheduledView', () => this.render())
        store.subscribe('calendarMonth', () => this.render())
        store.subscribe('calendarSelectedDate', () => this.render())
        store.subscribe('selectedProjectId', () => {
            clearTodoSelection() // Clear selection when switching views
            this.render()
        })
        store.subscribe('selectedAreaId', () => {
            clearTodoSelection() // Clear selection when switching views
            renderAreasDropdown(this.areaListContainer, this.toolbarAreasDropdown, this.areaListDivider)
            updateAreasLabel(this.toolbarAreasLabel)
            this.render()
        })
        store.subscribe('showProjectsView', () => this.render())
        store.subscribe('todos', () => this.renderAll())
        store.subscribe('checklistItems', () => this.render())
        store.subscribe('checklistAvailable', () => this.render())
        store.subscribe('projects', () => {
            renderProjects(this.projectList)
            this.todoModal.updateProjectSelect()
            updateSelectionBarProjectSelect(this.selectionProjectSelect)
        })
        store.subscribe('areas', () => {
            renderAreasDropdown(this.areaListContainer, this.toolbarAreasDropdown, this.areaListDivider)
            updateAreasLabel(this.toolbarAreasLabel)
            updateAreaHeader(this.areaHeader)
        })
        store.subscribe('categories', () => this.todoModal.updateCategorySelect())
        store.subscribe('contexts', () => this.todoModal.updateContextSelect())
        store.subscribe('priorities', () => {
            this.todoModal.updatePrioritySelect()
            updateSelectionBarPrioritySelect(this.selectionPrioritySelect)
        })
        store.subscribe('selectedTodoIds', () => this.render())
    }

    async initAuth() {
        // Suppress SIGNED_OUT events during initialization — session recovery
        // and token refresh can trigger transient SIGNED_OUT events
        this._suppressSignOut = true

        const { session, user } = await getSession()

        if (session) {
            const storedPassword = await getStoredPassword()
            if (storedPassword) {
                try {
                    await initializeEncryption(user, storedPassword)
                    await this.handleAuthSuccess(user)
                } catch (e) {
                    console.error('Auto-unlock failed:', e)
                    sessionStorage.removeItem('_ep')
                    store.set('pendingUser', user)
                    this.showUnlockModal()
                    this.hideLoadingScreen()
                }
            } else {
                store.set('pendingUser', user)
                this.showUnlockModal()
                this.hideLoadingScreen()
            }
        } else {
            this.authContainer.classList.add('active')
            this.hideLoadingScreen()
        }

        this._suppressSignOut = false

        onAuthStateChange(async () => {
            if (this._suppressSignOut) return

            // If we have a stored password and an active user, try to recover
            // the session before tearing down the app.  Spurious SIGNED_OUT
            // events can occur when another client rotates the session (e.g.,
            // parallel E2E tests sharing one user account, or multiple tabs).
            const storedPassword = await getStoredPassword()
            const currentUser = store.get('currentUser')
            if (storedPassword && currentUser) {
                this._suppressSignOut = true
                try {
                    const { error } = await supabase.auth.signInWithPassword({
                        email: currentUser.email,
                        password: storedPassword
                    })
                    if (!error) {
                        // Session recovered — wait for rotation events to settle
                        setTimeout(() => { this._suppressSignOut = false }, 2000)
                        return
                    }
                } catch (recoveryError) {
                    console.error('Session recovery failed:', recoveryError)
                }
                this._suppressSignOut = false
            }

            this.handleSignOut()
        })
    }

    initEventListeners() {
        // Auth tab switching
        document.querySelectorAll('.auth-tab').forEach(tab => {
            tab.addEventListener('click', (e) => {
                this.switchAuthTab(e.target.dataset.tab)
            })
        })

        // Login form
        this.loginForm.addEventListener('submit', async (e) => {
            e.preventDefault()
            await this.handleLogin()
        })

        // Signup form
        this.signupForm.addEventListener('submit', async (e) => {
            e.preventDefault()
            await this.handleSignup()
        })

        // Lock
        this.lockBtn.addEventListener('click', () => {
            this.closeToolbarMenu()
            this.lockApp()
        })

        // Logout
        this.logoutBtn.addEventListener('click', async () => {
            this.closeToolbarMenu()
            this._suppressSignOut = true
            await logout()
            this._suppressSignOut = false
            this.handleSignOut()
        })

        // Refresh data
        this.refreshBtn.addEventListener('click', () => {
            this.closeToolbarMenu()
            this.refreshData()
        })

        // Settings modal
        this.settingsBtn.addEventListener('click', () => {
            this.closeToolbarMenu()
            this.modalManager.open('settings')
        })
        // Keyboard shortcuts from menu
        this.keyboardShortcutsBtn.addEventListener('click', () => {
            this.closeToolbarMenu()
            this.modalManager.open('keyboardShortcuts')
        })
        // GTD Guide from menu
        this.gtdGuideBtn.addEventListener('click', () => {
            this.closeToolbarMenu()
            this.gtdGuideModal.open()
        })
        // GTD Guide from sidebar help icons
        events.on(Events.OPEN_GTD_GUIDE, (phase) => {
            this.gtdGuideModal.open(phase)
        })
        // Settings modal close buttons and backdrop are handled by ModalManager

        // Save settings
        this.settingsForm.addEventListener('submit', (e) => {
            e.preventDefault()
            this.saveSettings()
        })

        // Migrate data
        this.migrateDataBtn.addEventListener('click', () => this.migrateExistingData())

        // Email notifications toggle
        this.emailNotificationsEnabled.addEventListener('change', () => {
            this.notificationSettingsDetails.style.display = this.emailNotificationsEnabled.checked ? 'block' : 'none'
        })

        // Populate timezone dropdown
        this.populateTimezoneSelect()

        // Add project
        this.addProjectBtn.addEventListener('click', () => this.handleAddProject())
        this.newProjectInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleAddProject()
        })

        // Collapsible sidebar sections
        this.projectsSection.querySelector('.sidebar-section-header').addEventListener('click', () => {
            this.toggleSidebarSection(this.projectsSection)
        })

        // Unlock modal
        this.unlockForm.addEventListener('submit', (e) => {
            e.preventDefault()
            this.handleUnlock()
        })
        this.unlockLogoutBtn.addEventListener('click', () => logout())

        // Theme selector
        this.themeSelect.addEventListener('change', () => changeTheme(this.themeSelect.value))

        // Density selector
        this.densitySelect.addEventListener('change', () => changeDensity(this.densitySelect.value))

        // Delete all done button
        this.deleteAllDoneBtn.addEventListener('click', async () => {
            const doneTodos = store.get('todos').filter(t => t.gtd_status === 'done')
            if (doneTodos.length === 0) return
            if (!confirm(`Delete all ${doneTodos.length} done task${doneTodos.length !== 1 ? 's' : ''}?`)) return
            await bulkDeleteTodos(doneTodos.map(t => t.id))
        })

        // Export button
        this.exportBtn.addEventListener('click', () => this.exportModal.open())

        // Search input (debounced to avoid re-rendering on every keystroke)
        this._searchDebounceTimer = null
        this.searchInput.addEventListener('input', () => {
            clearTimeout(this._searchDebounceTimer)
            this._searchDebounceTimer = setTimeout(() => {
                store.set('searchQuery', this.searchInput.value.trim().toLowerCase())
                this.render()
            }, 150)
        })

        // Toolbar user menu toggle
        this.toolbarUserBtn.addEventListener('click', (e) => {
            e.stopPropagation()
            this.toggleToolbarMenu()
        })

        // Areas dropdown
        this.toolbarAreasBtn.addEventListener('click', (e) => {
            e.stopPropagation()
            this.toggleAreasMenu()
        })

        this.toolbarAreasDropdown.addEventListener('click', (e) => {
            const item = e.target.closest('[data-area-id]')
            if (item) {
                selectArea(item.dataset.areaId)
                this.closeAreasMenu()
            }
        })

        // Add new area from dropdown
        this.addAreaBtn.addEventListener('click', () => {
            this.closeAreasMenu()
            this.modalManager.open('manageAreas')
        })

        // Open manage areas modal
        this.manageAreasBtn.addEventListener('click', () => {
            this.closeAreasMenu()
            this.modalManager.open('manageAreas')
        })

        // Manage areas modal close buttons and backdrop are handled by ModalManager

        // Add new area
        this.addNewAreaBtn.addEventListener('click', () => this.handleAddArea())
        this.newAreaInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleAddArea()
        })

        // Open manage projects modal
        this.manageProjectsBtn.addEventListener('click', () => this.modalManager.open('manageProjects'))

        // Manage projects modal close buttons and backdrop are handled by ModalManager

        // Add new project in modal
        this.addNewProjectBtn.addEventListener('click', () => this.handleAddProjectInModal())
        this.newProjectModalInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleAddProjectInModal()
        })

        // Open manage templates modal
        this.manageTemplatesBtn.addEventListener('click', () => this.modalManager.open('manageTemplates'))

        // Add new template in modal
        this.addTemplateBtn.addEventListener('click', () => this.handleAddTemplate())
        this.newTemplateInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleAddTemplate()
        })

        // Keyboard shortcuts modal close buttons and backdrop are handled by ModalManager

        // Initialize sidebar resize
        this.initSidebarResize()

        // Register document-level listeners (cleaned up on sign-out)
        this.initGlobalListeners()
    }

    handleKeyboardShortcut(e) {
        const activeElement = document.activeElement
        const isTyping = activeElement.tagName === 'INPUT' ||
                       activeElement.tagName === 'TEXTAREA' ||
                       activeElement.tagName === 'SELECT' ||
                       activeElement.isContentEditable

        const modalOpen = this.modalManager.isAnyOpen()

        // Ctrl+Z / Cmd+Z to undo
        if (e.code === 'KeyZ' && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
            e.preventDefault()
            performUndo()
            return
        }

        // 'n' to create new item
        if (e.code === 'KeyN' && !isTyping && !modalOpen && !e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing) {
            e.preventDefault()
            this.todoModal.open()
        }

        // Shift+0-9 to quickly switch areas
        if (e.shiftKey && !isTyping && !modalOpen && !e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing) {
            const digitMatch = e.code.match(/^Digit(\d)$/)
            if (digitMatch) {
                const digit = parseInt(digitMatch[1], 10)
                e.preventDefault()
                selectAreaByShortcut(digit)
            }
        }

        // 0-9 (no shift) to quickly switch GTD views
        if (!e.shiftKey && !isTyping && !modalOpen && !e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing) {
            const digitMatch = e.code.match(/^Digit(\d)$/)
            if (digitMatch) {
                const digit = parseInt(digitMatch[1], 10)
                e.preventDefault()
                selectGtdStatusByShortcut(digit)
            }
        }

        // '/' to focus search input
        if (e.key === '/' && !isTyping && !modalOpen && !e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing) {
            e.preventDefault()
            this.searchInput.focus()
        }

        // 'k' or '?' to show keyboard shortcuts help
        if ((e.key === 'k' || e.key === '?') && !isTyping && !modalOpen && !e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing) {
            e.preventDefault()
            this.modalManager.open('keyboardShortcuts')
        }

        // 'g' to show GTD guide
        if (e.key === 'g' && !isTyping && !modalOpen && !e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing) {
            e.preventDefault()
            this.gtdGuideModal.open()
        }

        // Escape to unfocus text inputs or clear selection
        if (e.key === 'Escape' && !modalOpen) {
            const selectedIds = store.get('selectedTodoIds')
            if (selectedIds && selectedIds.size > 0) {
                e.preventDefault()
                clearTodoSelection()
            } else if (isTyping) {
                e.preventDefault()
                document.activeElement.blur()
            }
        }
    }

    toggleToolbarMenu() {
        const isOpen = this.toolbarUserMenu.classList.toggle('open')
        this.toolbarUserBtn.setAttribute('aria-expanded', isOpen)
    }

    closeToolbarMenu() {
        this.toolbarUserMenu.classList.remove('open')
        this.toolbarUserBtn.setAttribute('aria-expanded', 'false')
    }

    toggleAreasMenu() {
        const isOpen = this.toolbarAreasMenu.classList.toggle('open')
        this.toolbarAreasBtn.setAttribute('aria-expanded', isOpen)
    }

    closeAreasMenu() {
        this.toolbarAreasMenu.classList.remove('open')
        this.toolbarAreasBtn.setAttribute('aria-expanded', 'false')
    }

    switchAuthTab(tabName) {
        document.querySelectorAll('.auth-tab').forEach(tab => {
            tab.classList.toggle('active', tab.dataset.tab === tabName)
        })
        document.querySelectorAll('.auth-form').forEach(form => {
            form.classList.toggle('active', form.id === `${tabName}Form`)
        })
        this.authMessage.innerHTML = ''
    }

    showMessage(message, type = 'error') {
        const className = type === 'error' ? 'error-message' : 'success-message'
        this.authMessage.innerHTML = `<div class="${className}">${escapeHtml(message)}</div>`
    }

    async handleLogin() {
        const email = document.getElementById('loginEmail').value
        const password = document.getElementById('loginPassword').value

        const submitBtn = this.loginForm.querySelector('button[type="submit"]')
        submitBtn.disabled = true
        submitBtn.textContent = 'Logging in...'

        this._suppressSignOut = true
        const result = await login(email, password)

        submitBtn.disabled = false
        submitBtn.textContent = 'Login'

        if (!result.success) {
            this._suppressSignOut = false
            this.showMessage(result.error, 'error')
        } else {
            this.loadingScreen.classList.remove('hidden')
            await this.handleAuthSuccess(result.user)
            this._suppressSignOut = false
        }
    }

    async handleSignup() {
        const email = document.getElementById('signupEmail').value
        const password = document.getElementById('signupPassword').value
        const passwordConfirm = document.getElementById('signupPasswordConfirm').value

        if (password !== passwordConfirm) {
            this.showMessage('Passwords do not match', 'error')
            return
        }

        const submitBtn = this.signupForm.querySelector('button[type="submit"]')
        submitBtn.disabled = true
        submitBtn.textContent = 'Signing up...'

        const result = await signup(email, password)

        submitBtn.disabled = false
        submitBtn.textContent = 'Sign Up'

        if (!result.success) {
            this.showMessage(result.error, 'error')
        } else {
            this.showMessage('Account created! Please check your email to confirm your account.', 'success')
            this.switchAuthTab('login')
        }
    }

    async handleAuthSuccess(user) {
        store.set('currentUser', user)
        this.authContainer.classList.remove('active')
        this.appContainer.classList.add('active')
        this.mainContainer.classList.remove('auth-mode')
        document.body.classList.add('fullscreen-mode')

        // Load all data
        try {
            await Promise.all([
                loadAreas(),
                loadCategories(),
                loadPriorities(),
                loadContexts(),
                loadProjects(),
                loadTodos(),
                loadChecklistItems()
            ])
        } catch (error) {
            console.error('Failed to load application data:', error)
            this.showMessage('Failed to load your data. Please refresh the page.', 'error')
            this.hideLoadingScreen()
            return
        }

        // Restore persisted UI state
        restoreSelectedArea()

        // Initialize browser history navigation and handle URL parameters
        initNavigation()

        // Load non-essential items without waiting
        loadThemeFromDatabase().catch(e => console.error('Failed to load theme:', e))
        loadDensityFromDatabase().catch(e => console.error('Failed to load density:', e))
        this.loadUserSettingsDisplay().catch(e => console.error('Failed to load user settings:', e))
        loadProjectTemplates().catch(e => console.error('Failed to load templates:', e))

        this.hideLoadingScreen()

        if (!this.marqueeSelect) {
            this.marqueeSelect = new MarqueeSelect({
                container: document.querySelector('.content'),
                todoList: this.todoList
            })
            this.marqueeSelect.init()
        }
    }

    async loadUserSettingsDisplay() {
        const settings = await loadUserSettings()
        const currentUser = store.get('currentUser')
        this.toolbarUsername.textContent = settings.username || currentUser.email
    }

    hideLoadingScreen() {
        this.loadingScreen.classList.add('hidden')
        this.mainContainer.classList.remove('loading')
        this.mainContainer.classList.add('loaded')
    }

    async refreshData() {
        this.refreshBtn.disabled = true
        this.refreshBtn.textContent = 'Refreshing...'

        // Suppress SIGNED_OUT events during refresh — background token refresh
        // failures can trigger spurious SIGNED_OUT events
        this._suppressSignOut = true

        try {
            await Promise.all([
                loadAreas(),
                loadCategories(),
                loadPriorities(),
                loadContexts(),
                loadProjects(),
                loadTodos(),
                loadChecklistItems(),
                loadProjectTemplates()
            ])
        } catch (error) {
            console.error('Error refreshing data:', error)
            alert('Failed to refresh data. Please check your connection and try again.')
        } finally {
            this._suppressSignOut = false
            this.refreshBtn.disabled = false
            this.refreshBtn.textContent = 'Refresh'
        }
    }

    handleSignOut() {
        if (this.marqueeSelect) {
            this.marqueeSelect.destroy()
            this.marqueeSelect = null
        }

        // Clean up document-level event listeners
        this.globalAbortController.abort()
        this.globalAbortController = new AbortController()

        store.reset()
        clearUndoStack()
        this.authContainer.classList.add('active')
        this.appContainer.classList.remove('active')
        this.mainContainer.classList.add('auth-mode')
        document.body.classList.remove('fullscreen-mode')
        this.loginForm.reset()
        this.signupForm.reset()
        this.authMessage.innerHTML = ''
        this.closeUnlockModal()

        // Re-register document-level listeners for next session
        this.initGlobalListeners()
    }

    lockApp() {
        lock()
        this.todoList.innerHTML = ''
        this.appContainer.classList.remove('active')
        this.mainContainer.classList.add('auth-mode')
        this.showUnlockModal()
    }

    showUnlockModal() {
        const pendingUser = store.get('pendingUser')
        this.unlockModal.classList.add('active')
        this.unlockError.style.display = 'none'
        this.unlockEmail.value = pendingUser?.email || ''
        this.unlockPassword.value = ''
        setTimeout(() => this.unlockPassword.focus(), 100)
    }

    closeUnlockModal() {
        this.unlockModal.classList.remove('active')
        this.unlockPassword.value = ''
        this.unlockError.style.display = 'none'
    }

    async handleUnlock() {
        const password = this.unlockPassword.value

        if (!password) {
            this.unlockError.textContent = 'Please enter your password'
            this.unlockError.style.display = 'block'
            return
        }

        this.unlockBtn.disabled = true
        this.unlockBtn.textContent = 'Unlocking...'
        this.unlockError.style.display = 'none'

        // Suppress SIGNED_OUT events during unlock — signInWithPassword can trigger
        // session rotation which fires a spurious SIGNED_OUT before SIGNED_IN
        this._suppressSignOut = true

        try {
            const result = await unlock(password)

            if (!result.success) {
                this.unlockError.textContent = result.error
                this.unlockError.style.display = 'block'
                this.unlockBtn.disabled = false
                this.unlockBtn.textContent = 'Unlock'
                return
            }

            this.closeUnlockModal()
            this.loadingScreen.classList.remove('hidden')
            await this.handleAuthSuccess(result.user)
        } catch (e) {
            console.error('Unlock error:', e)
            this.unlockError.textContent = 'Failed to unlock. Please try again.'
            this.unlockError.style.display = 'block'
        } finally {
            // Delay clearing the suppress flag — Supabase's signInWithPassword
            // session rotation can fire a spurious SIGNED_OUT event after the
            // Promise resolves, delivered via an async callback.  Give it time
            // to settle so we don't accidentally call handleSignOut.
            setTimeout(() => { this._suppressSignOut = false }, 2000)
            this.unlockBtn.disabled = false
            this.unlockBtn.textContent = 'Unlock'
        }
    }

    toggleSidebarSection(section) {
        const header = section.querySelector('.sidebar-section-header')
        const isCollapsed = section.classList.toggle('collapsed')
        header.setAttribute('aria-expanded', !isCollapsed)
    }

    async handleAddProject() {
        const name = this.newProjectInput.value.trim()
        if (!name) return

        this.addProjectBtn.disabled = true
        this.addProjectBtn.textContent = 'Adding...'

        try {
            await addProject(name)
            this.newProjectInput.value = ''
        } catch (error) {
            alert('Failed to add project')
        } finally {
            this.addProjectBtn.disabled = false
            this.addProjectBtn.textContent = 'Add Project'
        }
    }

    async handleAddArea() {
        const name = this.newAreaInput.value.trim()
        if (!name) return

        this.addNewAreaBtn.disabled = true
        this.addNewAreaBtn.textContent = 'Adding...'

        try {
            await addArea(name)
            this.newAreaInput.value = ''
            renderManageAreasList(this.manageAreasList)
        } catch (error) {
            alert('Failed to add area')
        } finally {
            this.addNewAreaBtn.disabled = false
            this.addNewAreaBtn.textContent = 'Add'
        }
    }


    async handleAddProjectInModal() {
        const name = this.newProjectModalInput.value.trim()
        if (!name) return

        this.addNewProjectBtn.disabled = true
        this.addNewProjectBtn.textContent = 'Adding...'

        try {
            await addProject(name)
            this.newProjectModalInput.value = ''
            renderManageProjectsList(this.manageProjectsList)
        } catch (error) {
            console.error('Failed to add project:', error)
            alert('Failed to add project')
        } finally {
            this.addNewProjectBtn.disabled = false
            this.addNewProjectBtn.textContent = 'Add'
        }
    }

    async handleAddTemplate() {
        const name = this.newTemplateInput.value.trim()
        if (!name) return

        this.addTemplateBtn.disabled = true
        this.addTemplateBtn.textContent = 'Adding...'

        try {
            await addProjectTemplate(name)
            this.newTemplateInput.value = ''
            renderTemplatesList(this.templatesList)
        } catch (error) {
            console.error('Failed to add template:', error)
            alert('Failed to add template')
        } finally {
            this.addTemplateBtn.disabled = false
            this.addTemplateBtn.textContent = 'Add'
        }
    }

    async loadSettingsModalData() {
        const currentUser = store.get('currentUser')
        const currentUsername = this.toolbarUsername.textContent
        if (currentUsername !== currentUser.email) {
            this.usernameInput.value = currentUsername
        } else {
            this.usernameInput.value = ''
        }

        const notificationSettings = await loadNotificationSettings()
        this.emailNotificationsEnabled.checked = notificationSettings.enabled
        this.notificationSettingsDetails.style.display = notificationSettings.enabled ? 'block' : 'none'
        this.notificationTime.value = notificationSettings.time
        this.timezoneSelect.value = notificationSettings.timezone
    }

    populateTimezoneSelect() {
        const timezones = Intl.supportedValuesOf('timeZone')
        const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone

        this.timezoneSelect.innerHTML = timezones.map(tz =>
            `<option value="${tz}"${tz === userTimezone ? ' selected' : ''}>${tz.replace(/_/g, ' ')}</option>`
        ).join('')
    }

    async saveSettings() {
        const username = this.usernameInput.value.trim()

        this.saveSettingsBtn.disabled = true
        this.saveSettingsBtn.textContent = 'Saving...'

        const result = await saveUserSettings({ username })

        // Save notification settings
        const notificationResult = await saveNotificationSettings({
            enabled: this.emailNotificationsEnabled.checked,
            time: this.notificationTime.value,
            timezone: this.timezoneSelect.value
        })

        this.saveSettingsBtn.disabled = false
        this.saveSettingsBtn.textContent = 'Save Settings'

        if (!result.success) {
            alert(result.error || 'Failed to save settings')
            return
        }

        if (!notificationResult.success) {
            alert(notificationResult.error || 'Failed to save notification settings')
            return
        }

        const currentUser = store.get('currentUser')
        this.toolbarUsername.textContent = username || currentUser.email

        this.modalManager.close('settings')
    }

    async migrateExistingData() {
        const encryptionKey = store.get('encryptionKey')
        if (!encryptionKey) {
            this.migrateStatus.textContent = 'Error: Encryption key not available. Please log out and log in again.'
            this.migrateStatus.style.color = '#c33'
            this.migrateStatus.style.display = 'block'
            return
        }

        this.migrateDataBtn.disabled = true
        this.migrateDataBtn.textContent = 'Encrypting...'
        this.migrateStatus.style.display = 'none'

        let todosEncrypted = 0
        let categoriesEncrypted = 0
        let errors = 0

        try {
            const { data: todos, error: todosError } = await supabase
                .from('todos')
                .select('id, text')

            if (todosError) throw new Error('Failed to load todos: ' + todosError.message)

            for (const todo of todos) {
                if (!isEncrypted(todo.text)) {
                    try {
                        const encryptedText = await CryptoUtils.encrypt(todo.text, encryptionKey)
                        const { error } = await supabase
                            .from('todos')
                            .update({ text: encryptedText })
                            .eq('id', todo.id)

                        if (error) {
                            console.error('Error encrypting todo:', error)
                            errors++
                        } else {
                            todosEncrypted++
                        }
                    } catch (e) {
                        console.error('Encryption error for todo:', e)
                        errors++
                    }
                }
            }

            const { data: categories, error: categoriesError } = await supabase
                .from('categories')
                .select('id, name')

            if (categoriesError) throw new Error('Failed to load categories: ' + categoriesError.message)

            for (const category of categories) {
                if (!isEncrypted(category.name)) {
                    try {
                        const encryptedName = await CryptoUtils.encrypt(category.name, encryptionKey)
                        const { error } = await supabase
                            .from('categories')
                            .update({ name: encryptedName })
                            .eq('id', category.id)

                        if (error) {
                            console.error('Error encrypting category:', error)
                            errors++
                        } else {
                            categoriesEncrypted++
                        }
                    } catch (e) {
                        console.error('Encryption error for category:', e)
                        errors++
                    }
                }
            }

            await loadCategories()
            await loadTodos()

            if (todosEncrypted === 0 && categoriesEncrypted === 0) {
                this.migrateStatus.textContent = 'All data is already encrypted!'
                this.migrateStatus.style.color = '#3c3'
            } else {
                let message = `Encrypted ${todosEncrypted} todo(s) and ${categoriesEncrypted} category(ies).`
                if (errors > 0) {
                    message += ` ${errors} error(s) occurred.`
                    this.migrateStatus.style.color = '#f90'
                } else {
                    this.migrateStatus.style.color = '#3c3'
                }
                this.migrateStatus.textContent = message
            }
        } catch (e) {
            console.error('Migration error:', e)
            this.migrateStatus.textContent = 'Error: ' + e.message
            this.migrateStatus.style.color = '#c33'
        } finally {
            this.migrateDataBtn.disabled = false
            this.migrateDataBtn.textContent = 'Encrypt Existing Data'
            this.migrateStatus.style.display = 'block'
        }
    }

    initSidebarResize() {
        if (!this.sidebarResizeHandle || !this.sidebar || !this.mainContent) return

        const savedWidth = localStorage.getItem('sidebarWidth')
        if (savedWidth) {
            const width = parseFloat(savedWidth)
            if (width >= 15 && width <= 30) {
                this.sidebar.style.width = `${width}%`
            }
        }

        let isResizing = false
        let startX = 0
        let startWidth = 0

        const startResize = (e) => {
            isResizing = true
            startX = e.clientX || e.touches[0].clientX
            startWidth = this.sidebar.getBoundingClientRect().width
            document.body.classList.add('sidebar-resizing')
            this.sidebarResizeHandle.classList.add('resizing')
            e.preventDefault()
        }

        const doResize = (e) => {
            if (!isResizing) return
            const clientX = e.clientX || (e.touches && e.touches[0].clientX)
            if (clientX === undefined) return

            const deltaX = clientX - startX
            const containerWidth = this.mainContent.getBoundingClientRect().width
            const newWidth = startWidth + deltaX
            const newWidthPercent = (newWidth / containerWidth) * 100

            const clampedPercent = Math.min(30, Math.max(15, newWidthPercent))
            this.sidebar.style.width = `${clampedPercent}%`
        }

        const stopResize = () => {
            if (!isResizing) return
            isResizing = false
            document.body.classList.remove('sidebar-resizing')
            this.sidebarResizeHandle.classList.remove('resizing')

            const containerWidth = this.mainContent.getBoundingClientRect().width
            const currentWidth = this.sidebar.getBoundingClientRect().width
            const widthPercent = (currentWidth / containerWidth) * 100
            localStorage.setItem('sidebarWidth', widthPercent.toFixed(2))
        }

        this.sidebarResizeHandle.addEventListener('mousedown', startResize)
        document.addEventListener('mousemove', doResize, { signal: this.globalAbortController.signal })
        document.addEventListener('mouseup', stopResize, { signal: this.globalAbortController.signal })

        this.sidebarResizeHandle.addEventListener('touchstart', startResize, { passive: false })
        document.addEventListener('touchmove', doResize, { passive: false, signal: this.globalAbortController.signal })
        document.addEventListener('touchend', stopResize, { signal: this.globalAbortController.signal })
    }

    /**
     * Register document-level event listeners using AbortController.
     * These are cleaned up on sign-out and re-registered for the next session.
     */
    initGlobalListeners() {
        const signal = this.globalAbortController.signal

        document.addEventListener('keydown', (e) => this.handleKeyboardShortcut(e), { signal })
        document.addEventListener('click', (e) => {
            if (this.toolbarUserMenu && !this.toolbarUserMenu.contains(e.target)) {
                this.closeToolbarMenu()
            }
            if (this.toolbarAreasMenu && !this.toolbarAreasMenu.contains(e.target)) {
                this.closeAreasMenu()
            }
        }, { signal })
    }

    render() {
        renderGtdTabBar(this.gtdTabBar)
        updateGtdStatusHeader(this.gtdStatusHeader)
        renderProjects(this.projectList)
        updateAreaHeader(this.areaHeader)
        renderTodos(this.todoList, {
            onEditTodo: (todoId) => this.todoModal.openEdit(todoId),
            onProjectClick: (projectId) => selectProject(projectId)
        })
    }

    renderAll() {
        renderGtdTabBar(this.gtdTabBar)
        updateGtdStatusHeader(this.gtdStatusHeader)
        renderProjects(this.projectList)
        renderAreasDropdown(this.areaListContainer, this.toolbarAreasDropdown, this.areaListDivider)
        updateAreasLabel(this.toolbarAreasLabel)
        updateAreaHeader(this.areaHeader)
        renderTodos(this.todoList, {
            onEditTodo: (todoId) => this.todoModal.openEdit(todoId),
            onProjectClick: (projectId) => selectProject(projectId)
        })
    }
}

// Initialize the app
new TodoApp()
