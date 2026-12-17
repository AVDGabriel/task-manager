import React, { useState, useEffect, useMemo } from 'react'
import '@avdgabriel/styleguide' // registers <sg-*> custom elements
import { getMFEBus } from '@avdgabriel/mfe-bus'
import { useI18n } from '@avdgabriel/i18n/react'
import { I18N_OPTIONS } from './i18n'
import { Task, TaskStep, SmartListId, SortMode } from './types'
import { Icon, SgInputField, SgSelectField, SgTextareaField } from './sg'
import './index.css'

// Resolve MFE bus instance (supports both shared @avdgabriel/mfe-bus and legacy window.__MFE_BUS__)
function resolveBus(): any {
  try {
    const bus = getMFEBus()
    if (bus) return bus
  } catch {
    // Fallback
  }
  try {
    // @ts-ignore
    if (typeof window !== 'undefined' && window.__MFE_BUS__) {
      // @ts-ignore
      return window.__MFE_BUS__
    }
  } catch {
    // Standalone fallback
  }
  return null
}

interface TaskManagerProps {
  apiBaseUrl?: string
  initialUserId?: string
  initialTasks?: Task[]
  /**
   * Provided by the host: returns a fresh Firebase ID token for the signed-in user.
   * The host API derives the owner from this token only; without it (e.g. standalone)
   * every API call is rejected and the demo/offline mode is used.
   */
  getAuthToken?: () => Promise<string | null>
}

const DEFAULT_DEMO_TASKS: Task[] = [
  {
    id: 'demo-task-1',
    userId: 'demo-user',
    title: 'Review Rsbuild Module Federation configuration',
    completed: false,
    important: true,
    inMyDay: true,
    dueDate: new Date(Date.now() + 86400000).toISOString(),
    notes: 'Ensure port 3002 is exposed with CORS headers and mf-manifest.json',
    listName: 'Tasks',
    steps: [
      { id: 'step-1-1', taskId: 'demo-task-1', title: 'Check singleton react sharing', completed: true },
      { id: 'step-1-2', taskId: 'demo-task-1', title: 'Verify dist output assetPrefix', completed: false },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'demo-task-2',
    userId: 'demo-user',
    title: 'Design Microsoft To-Do Fluent aesthetic UI',
    completed: true,
    important: true,
    inMyDay: true,
    dueDate: new Date().toISOString(),
    notes: 'Circular checkboxes, smart lists (My Day, Important, Planned), subtasks drawer.',
    listName: 'Tasks',
    steps: [
      { id: 'step-2-1', taskId: 'demo-task-2', title: 'Implement sidebar smart lists', completed: true },
      { id: 'step-2-2', taskId: 'demo-task-2', title: 'Add quick-add input bar', completed: true },
      { id: 'step-2-3', taskId: 'demo-task-2', title: 'Create subtasks detail drawer', completed: true },
    ],
    createdAt: new Date(Date.now() - 3600000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'demo-task-3',
    userId: 'demo-user',
    title: 'Connect shared PostgreSQL task database',
    completed: false,
    important: false,
    inMyDay: false,
    dueDate: new Date(Date.now() + 172800000).toISOString(),
    notes: 'Store user tasks under auth:user from mfe-bus in postgres tasks table.',
    listName: 'Work',
    steps: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
]

/** Saved by these names; only what people read is translated. */
const DEFAULT_CUSTOM_LISTS = ['Work', 'Personal']
const DEFAULT_LIST_KEYS: Record<string, string> = { Work: 'task-manager.list.work', Personal: 'task-manager.list.personal' }

export const TaskManager: React.FC<TaskManagerProps> = ({
  apiBaseUrl = '',
  initialUserId,
  initialTasks,
  getAuthToken,
}) => {
  const mfeBus = useMemo(() => resolveBus(), [])
  const { t: tr, locale } = useI18n(I18N_OPTIONS)
  const listLabel = (name: string) => {
    const key = DEFAULT_LIST_KEYS[name]
    const text = key ? tr(key) : name
    return text === key ? name : text
  }

  // Every API call carries the host-issued ID token; the server ignores client-sent user ids.
  const apiFetch = async (url: string, init: RequestInit = {}): Promise<Response> => {
    const token = getAuthToken ? await getAuthToken().catch(() => null) : null
    const headers = new Headers(init.headers)
    // Not `Authorization`: on UAT, Traefik basic auth owns that header.
    if (token) headers.set('X-Firebase-Id-Token', token)
    return fetch(url, { ...init, headers })
  }

  // Theme state synced with personal website (mfe-bus + document.documentElement)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const busTheme = mfeBus?.getState?.('theme')
      if (busTheme === 'light' || busTheme === 'dark') return busTheme
      if (typeof document !== 'undefined') {
        if (document.documentElement.classList.contains('light')) return 'light'
        if (document.documentElement.classList.contains('dark')) return 'dark'
      }
      if (typeof window !== 'undefined') {
        const storedTheme = window.localStorage.getItem('theme')
        if (storedTheme === 'light' || storedTheme === 'dark') return storedTheme
      }
    } catch {}
    return 'dark'
  })

  // Current authenticated user (from host mfe-bus or prop)
  const [userId, setUserId] = useState<string>(() => {
    if (initialUserId) return initialUserId
    try {
      const stateUser = mfeBus?.getState?.('auth:user')
      if (stateUser?.id || stateUser?.email) {
        return stateUser.id || stateUser.email
      }
    } catch {}
    return ''
  })
  const [userEmail, setUserEmail] = useState<string>(() => {
    try {
      const stateUser = mfeBus?.getState?.('auth:user')
      if (stateUser?.name || stateUser?.email) {
        return stateUser.name || stateUser.email
      }
    } catch {}
    return ''
  })
  const [tasks, setTasks] = useState<Task[]>(initialTasks || [])
  const [customLists, setCustomLists] = useState<string[]>(DEFAULT_CUSTOM_LISTS)
  const [activeList, setActiveList] = useState<SmartListId>('my-day')
  const [newListName, setNewListName] = useState('')
  const [isAddingList, setIsAddingList] = useState(false)
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [completedOpen, setCompletedOpen] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [sortMode, setSortMode] = useState<SortMode>('default')
  const [loading, setLoading] = useState(false)
  const [isOnlineBackend, setIsOnlineBackend] = useState(false)

  // Quick-Add bar state
  const [quickTitle, setQuickTitle] = useState('')
  const [quickDueDate, setQuickDueDate] = useState<string>('')
  const [quickImportant, setQuickImportant] = useState(false)
  const [quickInMyDay, setQuickInMyDay] = useState(false)
  const [quickAddFocused, setQuickAddFocused] = useState(false)

  // Step input in drawer
  const [newStepTitle, setNewStepTitle] = useState('')

  // Selected task ref
  const selectedTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) || null,
    [tasks, selectedTaskId],
  )

  // Subscribe to mfe-bus theme & auth + HTML class observer
  useEffect(() => {
    const unsubscribers: Array<() => void> = []

    const applyUser = (user: any) => {
      if (user?.id || user?.email) {
        setUserId(user.id || user.email)
        setUserEmail(user.name || user.email || 'User')
      } else if (user === null) {
        setUserId(initialUserId || '')
        setUserEmail('')
      }
    }

    try {
      if (mfeBus) {
        if (typeof mfeBus.subscribeState === 'function') {
          unsubscribers.push(
            mfeBus.subscribeState('auth:user', (u: any) => applyUser(u)),
          )
          unsubscribers.push(
            mfeBus.subscribeState('theme', (t: any) => {
              if (t === 'light' || t === 'dark') setTheme(t)
            }),
          )
        } else if (typeof mfeBus.getState === 'function') {
          const stateUser = mfeBus.getState('auth:user')
          if (stateUser) applyUser(stateUser)
          const stateTheme = mfeBus.getState('theme')
          if (stateTheme === 'light' || stateTheme === 'dark') setTheme(stateTheme)
        }

        if (typeof mfeBus.on === 'function') {
          unsubscribers.push(
            mfeBus.on('auth:user', (u: any) => applyUser(u)),
          )
          unsubscribers.push(
            mfeBus.on('auth:changed', (payload: any) => {
              applyUser(payload?.user ?? null)
            }),
          )
          unsubscribers.push(
            mfeBus.on('theme:changed', (payload: any) => {
              if (payload?.theme === 'light' || payload?.theme === 'dark') {
                setTheme(payload.theme)
              }
            }),
          )
        }
      }
    } catch {
      // Fallback
    }

    // Also observe document.documentElement class changes (next-themes toggles .dark / .light on <html>)
    let observer: MutationObserver | null = null
    if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') {
      const checkHtmlTheme = () => {
        const htmlEl = document.documentElement
        if (htmlEl.classList.contains('dark')) {
          setTheme('dark')
        } else if (htmlEl.classList.contains('light')) {
          setTheme('light')
        }
      }
      observer = new MutationObserver(checkHtmlTheme)
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class'],
      })
    }

    return () => {
      unsubscribers.forEach((unsub) => {
        try {
          unsub()
        } catch {}
      })
      if (observer) observer.disconnect()
    }
  }, [mfeBus, initialUserId])

  // Load custom lists helper
  const loadStoredLists = (activeUserId: string): string[] | null => {
    try {
      const storedLists = localStorage.getItem(`task_lists_${activeUserId}`)
      if (storedLists) {
        const parsed = JSON.parse(storedLists)
        if (Array.isArray(parsed)) return parsed
      }
    } catch {}
    return null
  }

  const saveListsLocally = (nextLists: string[]) => {
    const activeUserId = userId || 'demo-user'
    setCustomLists(nextLists)
    try {
      localStorage.setItem(`task_lists_${activeUserId}`, JSON.stringify(nextLists))
    } catch {}
  }

  // Load tasks when userId or apiBaseUrl changes
  useEffect(() => {
    if (!userId) return

    const storedCustomLists = loadStoredLists(userId)
    if (storedCustomLists) {
      setCustomLists(storedCustomLists)
    }

    if (initialTasks && initialTasks.length > 0) return

    async function fetchTasks() {
      setLoading(true)
      try {
        const endpoint = `${apiBaseUrl}/api/tasks?userId=${encodeURIComponent(userId)}`
        const res = await apiFetch(endpoint)
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data.tasks)) {
            setTasks(data.tasks)
            setIsOnlineBackend(true)

            // Extract custom lists from tasks and merge with stored lists
            const taskLists = new Set<string>()
            data.tasks.forEach((t: Task) => {
              if (t.listName && t.listName !== 'Tasks') taskLists.add(t.listName)
            })
            const baseLists = loadStoredLists(userId) ?? DEFAULT_CUSTOM_LISTS
            const mergedLists = Array.from(new Set([...baseLists, ...Array.from(taskLists)]))
            setCustomLists(mergedLists)
            setLoading(false)
            return
          }
        }
      } catch {
        // Fallback to local storage
      }

      // Offline / standalone storage
      try {
        const stored = localStorage.getItem(`tasks_${userId}`)
        if (stored) {
          setTasks(JSON.parse(stored))
        } else {
          setTasks([])
        }
      } catch {
        setTasks([])
      }
      setIsOnlineBackend(false)
      setLoading(false)
    }

    fetchTasks()
  }, [userId, apiBaseUrl, initialTasks])

  // Sync to localStorage when offline
  const saveTasksLocally = (newTasks: Task[]) => {
    const activeUserId = userId || 'demo-user'
    setTasks(newTasks)
    try {
      localStorage.setItem(`tasks_${activeUserId}`, JSON.stringify(newTasks))
    } catch {}
  }

  // Delete Custom List
  const handleDeleteList = async (listNameToDelete: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation()

    const nextLists = customLists.filter((name) => name !== listNameToDelete)
    saveListsLocally(nextLists)

    // Remove tasks belonging to the deleted list
    const tasksToDelete = tasks.filter((t) => t.listName === listNameToDelete)
    const remainingTasks = tasks.filter((t) => t.listName !== listNameToDelete)
    saveTasksLocally(remainingTasks)

    if (selectedTask && selectedTask.listName === listNameToDelete) {
      setSelectedTaskId(null)
    }

    if (activeList === listNameToDelete) {
      setActiveList('my-day')
    }

    const activeUserId = userId || 'demo-user'
    try {
      await apiFetch(
        `${apiBaseUrl}/api/tasks?userId=${encodeURIComponent(activeUserId)}&listName=${encodeURIComponent(listNameToDelete)}`,
        { method: 'DELETE' },
      )
    } catch {
      // Fallback: delete individual tasks if needed
      for (const t of tasksToDelete) {
        apiFetch(`${apiBaseUrl}/api/tasks?id=${encodeURIComponent(t.id)}`, {
          method: 'DELETE',
        }).catch(() => {})
      }
    }
  }

  // Create Task
  const handleCreateTask = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!quickTitle.trim()) return

    const activeUserId = userId || 'demo-user'
    const listForNewTask =
      activeList === 'my-day' || activeList === 'important' || activeList === 'planned'
        ? 'Tasks'
        : activeList

    const shouldBeInMyDay = activeList === 'my-day' || quickInMyDay
    const shouldBeImportant = activeList === 'important' || quickImportant
    const finalDueDate =
      activeList === 'planned' && !quickDueDate
        ? new Date(Date.now() + 86400000).toISOString()
        : quickDueDate || null

    const optimisticId = `task-${Date.now()}`
    const newTask: Task = {
      id: optimisticId,
      userId: activeUserId,
      title: quickTitle.trim(),
      completed: false,
      important: shouldBeImportant,
      inMyDay: shouldBeInMyDay,
      dueDate: finalDueDate,
      notes: '',
      listName: listForNewTask,
      steps: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    const updated = [newTask, ...tasks]
    saveTasksLocally(updated)
    setQuickTitle('')
    setQuickDueDate('')
    setQuickImportant(false)
    setQuickInMyDay(false)

    // Call API if available
    try {
      const res = await apiFetch(`${apiBaseUrl}/api/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: activeUserId,
          title: newTask.title,
          listName: newTask.listName,
          important: newTask.important,
          inMyDay: newTask.inMyDay,
          dueDate: newTask.dueDate,
          notes: newTask.notes,
        }),
      })
      if (res.ok) {
        const data = await res.json()
        if (data.task) {
          setTasks((curr) => curr.map((t) => (t.id === optimisticId ? data.task : t)))
        }
      }
    } catch {
      // Keep optimistic
    }
  }

  // Toggle Task Completion
  const handleToggleComplete = async (taskId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation()
    const task = tasks.find((t) => t.id === taskId)
    if (!task) return

    const nextCompleted = !task.completed
    const updated = tasks.map((t) =>
      t.id === taskId
        ? { ...t, completed: nextCompleted, updatedAt: new Date().toISOString() }
        : t,
    )
    saveTasksLocally(updated)

    try {
      await apiFetch(`${apiBaseUrl}/api/tasks`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: taskId, completed: nextCompleted }),
      })
    } catch {}
  }

  // Toggle Important
  const handleToggleImportant = async (taskId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation()
    const task = tasks.find((t) => t.id === taskId)
    if (!task) return

    const nextImportant = !task.important
    const updated = tasks.map((t) =>
      t.id === taskId
        ? { ...t, important: nextImportant, updatedAt: new Date().toISOString() }
        : t,
    )
    saveTasksLocally(updated)

    try {
      await apiFetch(`${apiBaseUrl}/api/tasks`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: taskId, important: nextImportant }),
      })
    } catch {}
  }

  // Toggle In My Day
  const handleToggleMyDay = async (taskId: string) => {
    const task = tasks.find((t) => t.id === taskId)
    if (!task) return

    const nextInMyDay = !task.inMyDay
    const updated = tasks.map((t) =>
      t.id === taskId
        ? { ...t, inMyDay: nextInMyDay, updatedAt: new Date().toISOString() }
        : t,
    )
    saveTasksLocally(updated)

    try {
      await apiFetch(`${apiBaseUrl}/api/tasks`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: taskId, inMyDay: nextInMyDay }),
      })
    } catch {}
  }

  // Update Task Title
  const handleUpdateTitle = async (taskId: string, title: string) => {
    const updated = tasks.map((t) => (t.id === taskId ? { ...t, title } : t))
    saveTasksLocally(updated)

    try {
      await apiFetch(`${apiBaseUrl}/api/tasks`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: taskId, title }),
      })
    } catch {}
  }

  // Update Notes
  const handleUpdateNotes = async (taskId: string, notes: string) => {
    const updated = tasks.map((t) => (t.id === taskId ? { ...t, notes } : t))
    saveTasksLocally(updated)

    try {
      await apiFetch(`${apiBaseUrl}/api/tasks`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: taskId, notes }),
      })
    } catch {}
  }

  // Update Due Date
  const handleUpdateDueDate = async (taskId: string, dueDate: string | null) => {
    const updated = tasks.map((t) => (t.id === taskId ? { ...t, dueDate } : t))
    saveTasksLocally(updated)

    try {
      await apiFetch(`${apiBaseUrl}/api/tasks`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: taskId, dueDate }),
      })
    } catch {}
  }

  // Delete Task
  const handleDeleteTask = async (taskId: string) => {
    const updated = tasks.filter((t) => t.id !== taskId)
    saveTasksLocally(updated)
    if (selectedTaskId === taskId) {
      setSelectedTaskId(null)
    }

    try {
      await apiFetch(`${apiBaseUrl}/api/tasks?id=${encodeURIComponent(taskId)}`, {
        method: 'DELETE',
      })
    } catch {}
  }

  // Add Step
  const handleAddStep = async (taskId: string, stepTitle: string) => {
    if (!stepTitle.trim()) return

    const newStep: TaskStep = {
      id: `step-${Date.now()}`,
      taskId,
      title: stepTitle.trim(),
      completed: false,
    }

    const updated = tasks.map((t) =>
      t.id === taskId ? { ...t, steps: [...(t.steps || []), newStep] } : t,
    )
    saveTasksLocally(updated)
    setNewStepTitle('')

    try {
      await apiFetch(`${apiBaseUrl}/api/tasks`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: taskId, addStep: stepTitle.trim() }),
      })
    } catch {}
  }

  // Toggle Step Completion
  const handleToggleStep = async (taskId: string, stepId: string) => {
    const updated = tasks.map((t) => {
      if (t.id !== taskId) return t
      const nextSteps = (t.steps || []).map((s) =>
        s.id === stepId ? { ...s, completed: !s.completed } : s,
      )
      return { ...t, steps: nextSteps }
    })
    saveTasksLocally(updated)

    try {
      await apiFetch(`${apiBaseUrl}/api/tasks`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: taskId, toggleStepId: stepId }),
      })
    } catch {}
  }

  // Delete Step
  const handleDeleteStep = async (taskId: string, stepId: string) => {
    const updated = tasks.map((t) => {
      if (t.id !== taskId) return t
      return { ...t, steps: (t.steps || []).filter((s) => s.id !== stepId) }
    })
    saveTasksLocally(updated)

    try {
      await apiFetch(`${apiBaseUrl}/api/tasks`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: taskId, deleteStepId: stepId }),
      })
    } catch {}
  }

  // Filter & Sort tasks
  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      // Search query filter
      if (
        searchQuery &&
        !t.title.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !(t.notes || '').toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false
      }

      // Smart list filters
      if (activeList === 'my-day') return t.inMyDay
      if (activeList === 'important') return t.important
      if (activeList === 'planned') return Boolean(t.dueDate)
      if (activeList === 'tasks') return true

      // Custom list filter
      return t.listName === activeList
    })
  }, [tasks, activeList, searchQuery])

  const sortedTasks = useMemo(() => {
    const list = [...filteredTasks]
    if (sortMode === 'importance') {
      return list.sort((a, b) => (b.important ? 1 : 0) - (a.important ? 1 : 0))
    }
    if (sortMode === 'dueDate') {
      return list.sort((a, b) => {
        if (!a.dueDate) return 1
        if (!b.dueDate) return -1
        return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
      })
    }
    if (sortMode === 'alphabetical') {
      return list.sort((a, b) => a.title.localeCompare(b.title))
    }
    if (sortMode === 'creationDate') {
      return list.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )
    }
    return list
  }, [filteredTasks, sortMode])

  const uncompletedTasks = useMemo(
    () => sortedTasks.filter((t) => !t.completed),
    [sortedTasks],
  )
  const completedTasks = useMemo(
    () => sortedTasks.filter((t) => t.completed),
    [sortedTasks],
  )

  // Smart List item counts
  const counts = useMemo(() => {
    return {
      myDay: tasks.filter((t) => t.inMyDay && !t.completed).length,
      important: tasks.filter((t) => t.important && !t.completed).length,
      planned: tasks.filter((t) => Boolean(t.dueDate) && !t.completed).length,
      tasks: tasks.filter((t) => !t.completed).length,
    }
  }, [tasks])

  const isCustomActiveList =
    activeList !== 'my-day' &&
    activeList !== 'important' &&
    activeList !== 'planned' &&
    activeList !== 'tasks'

  // Active list title & icon
  const listMeta = useMemo(() => {
    switch (activeList) {
      case 'my-day':
        return {
          title: tr('task-manager.list.my-day'),
          icon: <Icon name="sun" size={24} className="text-sg-warning shrink-0" />,
          subtitle: new Intl.DateTimeFormat(locale, {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          }).format(new Date()),
        }
      case 'important':
        return {
          title: tr('task-manager.list.important'),
          icon: <Icon name="star" size={24} filled className="text-sg-primary shrink-0" />,
          subtitle: tr('task-manager.list.subtitle.important'),
        }
      case 'planned':
        return {
          title: tr('task-manager.list.planned'),
          icon: <Icon name="calendar" size={24} className="text-sg-primary shrink-0" />,
          subtitle: tr('task-manager.list.subtitle.planned'),
        }
      case 'tasks':
        return {
          title: tr('task-manager.list.tasks'),
          icon: <Icon name="square-check" size={24} className="text-sg-primary shrink-0" />,
          subtitle: tr('task-manager.list.subtitle.tasks'),
        }
      default:
        return {
          title: listLabel(activeList),
          icon: <Icon name="folder" size={24} className="text-sg-primary shrink-0" />,
          subtitle: tr('task-manager.list.subtitle.custom'),
        }
    }
  }, [activeList, tr, locale])

  const createList = () => {
    const trimmed = newListName.trim()
    if (!trimmed) return
    const nextLists = Array.from(new Set([...customLists, trimmed]))
    saveListsLocally(nextLists)
    setActiveList(trimmed)
    setNewListName('')
    setIsAddingList(false)
  }

  const moveToList = (taskId: string, nextList: string) => {
    const updated = tasks.map((t) => (t.id === taskId ? { ...t, listName: nextList } : t))
    saveTasksLocally(updated)
    apiFetch(`${apiBaseUrl}/api/tasks`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: taskId, listName: nextList }),
    }).catch(() => {})
  }

  return (
    <div
      data-theme={theme}
      className={theme === 'dark' ? 'mfe-task-manager dark h-full w-full' : 'mfe-task-manager h-full w-full'}
    >
      <div className="flex h-full min-h-[700px] w-full bg-sg-bg text-sg-text overflow-hidden font-sans rounded-2xl border border-sg-border shadow-xl transition-colors">
        {/* 1. SIDEBAR */}
        <aside
          className={`${
            sidebarOpen ? 'w-64 md:w-72' : 'w-0'
          } transition-all duration-300 ease-in-out shrink-0 bg-sg-surface border-r border-sg-border flex flex-col justify-between overflow-hidden`}
        >
          <div className="p-4 space-y-6 flex-1 overflow-y-auto">
            {/* User Account / Status */}
            <div className="flex items-center justify-between pb-3 border-b border-sg-border">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-full bg-teal-500/10 border border-teal-500/20 text-sg-primary flex items-center justify-center shrink-0">
                  <Icon name="square-check" />
                </div>
                <div className="overflow-hidden min-w-0">
                  <div className="text-sm font-semibold truncate">
                    {userEmail || tr('task-manager.sidebar.default-user')}
                  </div>
                  <div className="text-[11px] text-sg-text-muted flex items-center gap-1.5">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        isOnlineBackend ? 'bg-sg-success' : 'bg-sg-warning'
                      }`}
                    />
                    <span className="truncate">
                      {isOnlineBackend ? tr('task-manager.sidebar.synced') : tr('task-manager.sidebar.local')}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Smart Lists */}
            <nav className="space-y-1">
              <NavItem
                active={activeList === 'my-day'}
                icon={<Icon name="sun" className="text-sg-warning shrink-0" />}
                label={tr('task-manager.list.my-day')}
                count={counts.myDay}
                onClick={() => setActiveList('my-day')}
              />
              <NavItem
                active={activeList === 'important'}
                icon={<Icon name="star" className="text-sg-primary shrink-0" />}
                label={tr('task-manager.list.important')}
                count={counts.important}
                onClick={() => setActiveList('important')}
              />
              <NavItem
                active={activeList === 'planned'}
                icon={<Icon name="calendar" className="text-sg-primary shrink-0" />}
                label={tr('task-manager.list.planned')}
                count={counts.planned}
                onClick={() => setActiveList('planned')}
              />
              <NavItem
                active={activeList === 'tasks'}
                icon={<Icon name="square-check" className="text-sg-primary shrink-0" />}
                label={tr('task-manager.list.tasks')}
                count={counts.tasks}
                onClick={() => setActiveList('tasks')}
              />
            </nav>

            {/* Custom Lists Section */}
            <div className="pt-4 border-t border-sg-border space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-sg-text-muted uppercase tracking-wider pl-2">
                <span>{tr('task-manager.list.lists')}</span>
                <sg-button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsAddingList(true)}
                  title={tr('task-manager.list.add')}
                  aria-label={tr('task-manager.list.add')}
                >
                  <Icon name="plus" size={14} />
                </sg-button>
              </div>

              {isAddingList && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    createList()
                  }}
                  className="flex items-center gap-1.5 px-2"
                >
                  <div className="flex-1 min-w-0">
                    <SgInputField
                      placeholder={tr('task-manager.list.name-placeholder')}
                      aria-label={tr('task-manager.list.name-placeholder')}
                      value={newListName}
                      onValue={setNewListName}
                      onEnter={createList}
                      autofocus
                    />
                  </div>
                  <sg-button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsAddingList(false)}
                    title={tr('task-manager.quick.cancel')}
                    aria-label={tr('task-manager.quick.cancel')}
                  >
                    <Icon name="x" size={14} />
                  </sg-button>
                </form>
              )}

              <div className="space-y-1">
                {customLists.map((name) => {
                  const count = tasks.filter((t) => t.listName === name && !t.completed).length
                  return (
                    <div key={name} className="group flex items-center gap-1">
                      <div className="flex-1 min-w-0">
                        <NavItem
                          active={activeList === name}
                          icon={<Icon name="folder" className="text-sg-text-muted shrink-0" />}
                          label={listLabel(name)}
                          count={count}
                          onClick={() => setActiveList(name)}
                        />
                      </div>
                      <sg-button
                        variant="ghost"
                        size="sm"
                        onClick={(e: React.MouseEvent) => handleDeleteList(name, e)}
                        title={tr('task-manager.list.delete', { name: listLabel(name) })}
                        aria-label={tr('task-manager.list.delete', { name: listLabel(name) })}
                        class="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity"
                      >
                        <Icon name="trash" size={14} />
                      </sg-button>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </aside>

        {/* 2. MAIN TASK VIEW */}
        <main className="flex-1 flex flex-col min-w-0 bg-sg-bg overflow-hidden transition-colors">
          {/* Top Control Bar */}
          <div className="p-4 md:p-6 pb-2 border-b border-sg-border flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <sg-button
                variant="ghost"
                onClick={() => setSidebarOpen((v) => !v)}
                title={tr('task-manager.toolbar.toggle-sidebar')}
                aria-label={tr('task-manager.toolbar.toggle-sidebar')}
              >
                <Icon name="menu" size={20} />
              </sg-button>
              <div className="min-w-0">
                <div className="flex items-center gap-2.5">
                  {listMeta.icon}
                  <h1 className="text-2xl font-bold tracking-tight truncate m-0">{listMeta.title}</h1>
                  {isCustomActiveList && (
                    <sg-button
                      variant="ghost"
                      size="sm"
                      onClick={(e: React.MouseEvent) => handleDeleteList(activeList, e)}
                      title={tr('task-manager.list.delete', { name: listLabel(activeList) })}
                      aria-label={tr('task-manager.list.delete', { name: listLabel(activeList) })}
                    >
                      <Icon name="trash" />
                    </sg-button>
                  )}
                </div>
                <p className="text-xs text-sg-text-muted mt-0.5 mb-0">{listMeta.subtitle}</p>
              </div>
            </div>

            {/* Search & Sort Controls */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden sm:flex items-center gap-1 w-56">
                <SgInputField
                  placeholder={tr('task-manager.toolbar.search')}
                  aria-label={tr('task-manager.toolbar.search')}
                  value={searchQuery}
                  onValue={setSearchQuery}
                  prefixIcon="search"
                  style={{ flex: 1 }}
                />
                {searchQuery && (
                  <sg-button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSearchQuery('')}
                    title={tr('task-manager.drawer.clear')}
                    aria-label={tr('task-manager.drawer.clear')}
                  >
                    <Icon name="x" size={14} />
                  </sg-button>
                )}
              </div>

              {/* Sort Selector */}
              <SgSelectField
                value={sortMode}
                onValue={(v) => setSortMode(v as SortMode)}
                aria-label={tr('task-manager.sort.default')}
              >
                <option value="default">{tr('task-manager.sort.default')}</option>
                <option value="importance">{tr('task-manager.sort.importance')}</option>
                <option value="dueDate">{tr('task-manager.sort.due-date')}</option>
                <option value="alphabetical">{tr('task-manager.sort.alphabetical')}</option>
                <option value="creationDate">{tr('task-manager.sort.creation-date')}</option>
              </SgSelectField>
            </div>
          </div>

          {/* Task Scroll Container */}
          <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4">
            {/* Quick Add Bar */}
            <div
              className={`transition-all rounded-xl border bg-sg-surface shadow-sm ${
                quickAddFocused ? 'border-teal-500/70 ring-1 ring-teal-500/30' : 'border-sg-border'
              }`}
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  handleCreateTask()
                }}
                className="p-3"
              >
                <div className="flex items-center gap-2">
                  <sg-button
                    variant="ghost"
                    onClick={() => handleCreateTask()}
                    title={tr('task-manager.quick.add')}
                    aria-label={tr('task-manager.quick.add')}
                  >
                    <Icon name="plus" size={20} />
                  </sg-button>
                  <div className="flex-1 min-w-0">
                    <SgInputField
                      placeholder={tr('task-manager.quick.placeholder')}
                      aria-label={tr('task-manager.quick.placeholder')}
                      value={quickTitle}
                      onValue={setQuickTitle}
                      onEnter={() => handleCreateTask()}
                      onFocus={() => setQuickAddFocused(true)}
                    />
                  </div>
                </div>

                {/* Quick Actions tray shown when focused */}
                {quickAddFocused && (
                  <div className="mt-3 pt-3 border-t border-sg-border flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 flex-wrap">
                      <SgInputField
                        type="date"
                        aria-label={tr('task-manager.drawer.due-date')}
                        value={quickDueDate}
                        onValue={setQuickDueDate}
                      />
                      <sg-chip pressed={quickInMyDay || undefined} onClick={() => setQuickInMyDay((v) => !v)}>
                        <span className="inline-flex items-center gap-1.5">
                          <Icon name="sun" size={14} />
                          {tr('task-manager.list.my-day')}
                        </span>
                      </sg-chip>
                      <sg-chip pressed={quickImportant || undefined} onClick={() => setQuickImportant((v) => !v)}>
                        <span className="inline-flex items-center gap-1.5">
                          <Icon name="star" size={14} filled={quickImportant} />
                          {tr('task-manager.list.important')}
                        </span>
                      </sg-chip>
                    </div>

                    <div className="flex items-center gap-2">
                      <sg-button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setQuickTitle('')
                          setQuickAddFocused(false)
                        }}
                      >
                        {tr('task-manager.quick.cancel')}
                      </sg-button>
                      <sg-button
                        variant="primary"
                        size="sm"
                        disabled={!quickTitle.trim() || undefined}
                        onClick={() => handleCreateTask()}
                      >
                        {tr('task-manager.quick.add')}
                      </sg-button>
                    </div>
                  </div>
                )}
              </form>
            </div>

            {/* Uncompleted Task List */}
            <div className="space-y-1.5">
              {uncompletedTasks.map((task) => (
                <div
                  key={task.id}
                  onClick={() => setSelectedTaskId(task.id)}
                  className={`group flex items-center justify-between p-3.5 rounded-xl border transition-all cursor-pointer ${
                    selectedTaskId === task.id
                      ? 'bg-teal-500/5 border-teal-500/50 shadow-sm ring-1 ring-teal-500/20'
                      : 'bg-sg-surface border-sg-border hover:bg-sg-surface-raised'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <sg-checkbox
                      onClick={(e: React.MouseEvent) => handleToggleComplete(task.id, e)}
                      title={tr('task-manager.task.mark-completed')}
                      aria-label={tr('task-manager.task.mark-completed')}
                    />

                    {/* Task Title & Metadata */}
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium truncate">{task.title}</div>
                      <div className="flex flex-wrap items-center gap-3 mt-1 text-[11px] text-sg-text-muted">
                        {task.inMyDay && (
                          <span className="inline-flex items-center gap-1.5 text-sg-warning">
                            <Icon name="sun" size={12} className="shrink-0" />
                            <span>{tr('task-manager.list.my-day')}</span>
                          </span>
                        )}
                        {task.dueDate && (
                          <span className="inline-flex items-center gap-1.5 text-sg-primary">
                            <Icon name="calendar" size={12} className="shrink-0" />
                            <span>
                              {new Date(task.dueDate).toLocaleDateString(locale, {
                                month: 'short',
                                day: 'numeric',
                              })}
                            </span>
                          </span>
                        )}
                        {task.steps && task.steps.length > 0 && (
                          <span className="inline-flex items-center gap-1">
                            {tr('task-manager.task.steps-progress', {
                              done: task.steps.filter((s) => s.completed).length,
                              total: task.steps.length,
                            })}
                          </span>
                        )}
                        {activeList !== task.listName && task.listName && (
                          <span className="inline-flex items-center gap-1 truncate">
                            <Icon name="folder" size={12} className="shrink-0" />
                            <span className="truncate">{listLabel(task.listName)}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <ImportantButton
                    important={task.important}
                    title={tr('task-manager.task.toggle-important')}
                    onClick={(e) => handleToggleImportant(task.id, e)}
                  />
                </div>
              ))}

              {uncompletedTasks.length === 0 && (
                <sg-empty-state icon="square-check" heading={tr('task-manager.task.empty')} />
              )}
            </div>

            {/* Completed Accordion */}
            {completedTasks.length > 0 && (
              <div className="pt-4 border-t border-sg-border">
                <sg-button variant="ghost" size="sm" onClick={() => setCompletedOpen((v) => !v)}>
                  <Icon name={completedOpen ? 'chevron-down' : 'chevron-right'} />
                  <span>{tr('task-manager.task.completed', { count: completedTasks.length })}</span>
                </sg-button>

                {completedOpen && (
                  <div className="space-y-1.5 opacity-75 mt-2">
                    {completedTasks.map((task) => (
                      <div
                        key={task.id}
                        onClick={() => setSelectedTaskId(task.id)}
                        className="group flex items-center justify-between p-3 rounded-xl border border-sg-border bg-sg-surface hover:bg-sg-surface-raised transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-3.5 min-w-0 flex-1">
                          <sg-checkbox
                            checked
                            onClick={(e: React.MouseEvent) => handleToggleComplete(task.id, e)}
                            title={tr('task-manager.task.mark-incomplete')}
                            aria-label={tr('task-manager.task.mark-incomplete')}
                          />
                          <span className="text-sm text-sg-text-muted line-through truncate flex-1">
                            {task.title}
                          </span>
                        </div>

                        <ImportantButton
                          important={task.important}
                          title={tr('task-manager.task.toggle-important')}
                          onClick={(e) => handleToggleImportant(task.id, e)}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </main>

        {/* 3. TASK DETAIL DRAWER */}
        {selectedTask && (
          <aside className="w-80 md:w-96 shrink-0 bg-sg-surface border-l border-sg-border flex flex-col justify-between overflow-hidden shadow-2xl transition-all">
            <div className="p-5 flex-1 overflow-y-auto space-y-6">
              {/* Header: Checkbox + Title + Star + Close */}
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-sg-border">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <sg-checkbox
                    key={`${selectedTask.id}-${selectedTask.completed}`}
                    checked={selectedTask.completed || undefined}
                    onClick={() => handleToggleComplete(selectedTask.id)}
                    title={
                      selectedTask.completed
                        ? tr('task-manager.task.mark-incomplete')
                        : tr('task-manager.task.mark-completed')
                    }
                    aria-label={
                      selectedTask.completed
                        ? tr('task-manager.task.mark-incomplete')
                        : tr('task-manager.task.mark-completed')
                    }
                  />
                  <div className="flex-1 min-w-0">
                    <SgInputField
                      aria-label={tr('task-manager.quick.placeholder')}
                      value={selectedTask.title}
                      onValue={(v) => handleUpdateTitle(selectedTask.id, v)}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <ImportantButton
                    important={selectedTask.important}
                    title={tr('task-manager.task.toggle-important')}
                    onClick={() => handleToggleImportant(selectedTask.id)}
                  />
                  <sg-button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedTaskId(null)}
                    title={tr('task-manager.drawer.close')}
                    aria-label={tr('task-manager.drawer.close')}
                  >
                    <Icon name="x" />
                  </sg-button>
                </div>
              </div>

              {/* Steps */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-sg-text-muted uppercase tracking-wider">
                  {tr('task-manager.drawer.steps')}
                </div>
                <div className="space-y-1.5">
                  {(selectedTask.steps || []).map((step) => (
                    <div
                      key={step.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg bg-sg-bg border border-sg-border"
                    >
                      <sg-checkbox
                        key={`${step.id}-${step.completed}`}
                        checked={step.completed || undefined}
                        onClick={() => handleToggleStep(selectedTask.id, step.id)}
                        class="flex-1 min-w-0"
                      >
                        <span className={`text-xs ${step.completed ? 'line-through text-sg-text-muted' : ''}`}>
                          {step.title}
                        </span>
                      </sg-checkbox>
                      <sg-button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteStep(selectedTask.id, step.id)}
                        title={tr('task-manager.drawer.delete-task')}
                        aria-label={tr('task-manager.drawer.delete-task')}
                      >
                        <Icon name="trash" size={12} />
                      </sg-button>
                    </div>
                  ))}

                  {/* Add Step input */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      handleAddStep(selectedTask.id, newStepTitle)
                    }}
                    className="flex items-center gap-2 pt-1"
                  >
                    <div className="flex-1 min-w-0">
                      <SgInputField
                        placeholder={tr('task-manager.drawer.next-step')}
                        aria-label={tr('task-manager.drawer.next-step')}
                        value={newStepTitle}
                        onValue={setNewStepTitle}
                        onEnter={() => handleAddStep(selectedTask.id, newStepTitle)}
                        prefixIcon="plus"
                      />
                    </div>
                    {newStepTitle && (
                      <sg-button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleAddStep(selectedTask.id, newStepTitle)}
                      >
                        {tr('task-manager.drawer.add')}
                      </sg-button>
                    )}
                  </form>
                </div>
              </div>

              {/* Quick Action Tiles */}
              <div className="space-y-2">
                {/* Add to My Day */}
                <sg-button
                  variant={selectedTask.inMyDay ? 'outline' : 'secondary'}
                  block
                  onClick={() => handleToggleMyDay(selectedTask.id)}
                >
                  <span className="flex items-center justify-between gap-2.5" style={{ flex: 1 }}>
                    <span className="flex items-center gap-2.5">
                      <Icon name="sun" className="text-sg-warning shrink-0" />
                      <span>
                        {selectedTask.inMyDay
                          ? tr('task-manager.drawer.added-to-my-day')
                          : tr('task-manager.drawer.add-to-my-day')}
                      </span>
                    </span>
                    {selectedTask.inMyDay && <Icon name="check" size={14} className="shrink-0" />}
                  </span>
                </sg-button>

                {/* Due Date */}
                <div className="p-3 rounded-xl bg-sg-bg border border-sg-border text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Icon name="calendar" className="text-sg-primary shrink-0" />
                      <span>{tr('task-manager.drawer.due-date')}</span>
                    </div>
                    {selectedTask.dueDate && (
                      <sg-button variant="link" size="sm" onClick={() => handleUpdateDueDate(selectedTask.id, null)}>
                        {tr('task-manager.drawer.clear')}
                      </sg-button>
                    )}
                  </div>
                  <SgInputField
                    type="date"
                    aria-label={tr('task-manager.drawer.due-date')}
                    value={selectedTask.dueDate ? new Date(selectedTask.dueDate).toISOString().slice(0, 10) : ''}
                    onValue={(v) => handleUpdateDueDate(selectedTask.id, v ? new Date(v).toISOString() : null)}
                  />
                </div>

                {/* List Picker */}
                <div className="p-3 rounded-xl bg-sg-bg border border-sg-border text-xs flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Icon name="folder" className="text-sg-text-muted shrink-0" />
                    <span className="whitespace-nowrap">{tr('task-manager.drawer.list')}</span>
                  </div>
                  <SgSelectField
                    value={selectedTask.listName}
                    onValue={(v) => moveToList(selectedTask.id, v)}
                    aria-label={tr('task-manager.drawer.list')}
                  >
                    <option value="Tasks">{tr('task-manager.list.tasks')}</option>
                    {customLists.map((cl) => (
                      <option key={cl} value={cl}>
                        {listLabel(cl)}
                      </option>
                    ))}
                  </SgSelectField>
                </div>
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-sg-text-muted uppercase tracking-wider">
                  {tr('task-manager.drawer.notes')}
                </div>
                <SgTextareaField
                  rows={5}
                  placeholder={tr('task-manager.drawer.notes-placeholder')}
                  aria-label={tr('task-manager.drawer.notes')}
                  value={selectedTask.notes || ''}
                  onValue={(v) => handleUpdateNotes(selectedTask.id, v)}
                />
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-sg-border flex items-center justify-between text-xs text-sg-text-muted">
              <span>
                {tr('task-manager.drawer.created', {
                  date: new Date(selectedTask.createdAt).toLocaleDateString(locale, {
                    month: 'short',
                    day: 'numeric',
                  }),
                })}
              </span>
              <sg-button
                variant="ghost"
                size="sm"
                onClick={() => handleDeleteTask(selectedTask.id)}
                title={tr('task-manager.drawer.delete-task')}
                aria-label={tr('task-manager.drawer.delete-task')}
              >
                <Icon name="trash" />
              </sg-button>
            </div>
          </aside>
        )}
      </div>
    </div>
  )
}

/** A sidebar list entry: icon, name and open-task count. */
function NavItem({
  active,
  icon,
  label,
  count,
  onClick,
}: {
  active: boolean
  icon: React.ReactNode
  label: string
  count: number
  onClick: () => void
}) {
  return (
    <sg-button
      variant={active ? 'secondary' : 'ghost'}
      block
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
    >
      <span className="flex items-center justify-between gap-3 min-w-0" style={{ flex: 1 }}>
        <span className="flex items-center gap-3 min-w-0">
          {icon}
          <span className="truncate">{label}</span>
        </span>
        {count > 0 && <sg-badge size="sm">{count}</sg-badge>}
      </span>
    </sg-button>
  )
}

/** Star toggle; filled when the task is important. */
function ImportantButton({
  important,
  title,
  onClick,
}: {
  important: boolean
  title: string
  onClick: (e: React.MouseEvent) => void
}) {
  return (
    <sg-button
      variant="ghost"
      size="sm"
      onClick={onClick}
      title={title}
      aria-label={title}
      aria-pressed={important ? 'true' : 'false'}
    >
      <Icon name="star" filled={important} className={important ? 'text-sg-primary' : ''} />
    </sg-button>
  )
}

export default TaskManager
