const token = localStorage.getItem('token');
const user = JSON.parse(localStorage.getItem('user') || 'null');

if (!token || !user) {
  window.location.href = '/index.html';
}

document.getElementById('userGreeting').textContent = `Signed in as ${user.username}`;

document.getElementById('logoutBtn').addEventListener('click', () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = '/index.html';
});

let projects = [];
let activeProject = null;
let tasks = [];

const projectModal = new bootstrap.Modal(document.getElementById('projectModal'));
const taskModal = new bootstrap.Modal(document.getElementById('taskModal'));
const commentsModal = new bootstrap.Modal(document.getElementById('commentsModal'));

async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });
  if (res.status === 401 || res.status === 403) {
    localStorage.clear();
    window.location.href = '/index.html';
  }
  return res;
}

async function loadProjects() {
  const res = await apiFetch('/api/projects');
  projects = await res.json();
  renderProjects();
}

function renderProjects() {
  const list = document.getElementById('projectList');
  if (projects.length === 0) {
    list.innerHTML = '<li class="list-group-item text-muted small">No projects yet. Click + New.</li>';
    return;
  }

  list.innerHTML = projects
    .map(
      (p) => `
      <li class="list-group-item d-flex justify-content-between align-items-center project-item ${
        activeProject && activeProject.id === p.id ? 'active' : ''
      }" data-id="${p.id}">
        <span>${p.title}</span>
        <span class="badge bg-secondary rounded-pill">${p.task_count || 0}</span>
      </li>`
    )
    .join('');

  document.querySelectorAll('.project-item').forEach((el) => {
    el.addEventListener('click', () => selectProject(Number(el.dataset.id)));
  });
}

async function selectProject(projectId) {
  activeProject = projects.find((p) => p.id === projectId);
  if (!activeProject) return;

  renderProjects();
  document.getElementById('noProjectSelected').classList.add('d-none');
  document.getElementById('projectWorkspace').classList.remove('d-none');
  document.getElementById('activeProjectTitle').textContent = activeProject.title;
  document.getElementById('activeProjectDesc').textContent = activeProject.description || 'No description';

  await loadTasks(projectId);
}

async function loadTasks(projectId) {
  const res = await apiFetch(`/api/tasks/project/${projectId}`);
  tasks = await res.json();
  renderTasks();
}

function renderTasks() {
  const container = document.getElementById('taskList');
  const statusFilter = document.getElementById('statusFilter').value;
  const searchQuery = document.getElementById('searchInput').value.toLowerCase();

  const filtered = tasks.filter((t) => {
    const matchStatus = statusFilter === 'all' || t.status === statusFilter;
    const matchSearch = t.title.toLowerCase().includes(searchQuery);
    return matchStatus && matchSearch;
  });

  if (filtered.length === 0) {
    container.innerHTML = '<div class="col-12"><div class="alert alert-light text-center">No tasks found.</div></div>';
    return;
  }

  const statusBadges = {
    todo: '<span class="badge bg-secondary">To Do</span>',
    in_progress: '<span class="badge bg-primary">In Progress</span>',
    done: '<span class="badge bg-success">Done</span>',
  };

  container.innerHTML = filtered
    .map(
      (t) => `
      <div class="col-md-6 col-lg-4">
        <div class="card task-card priority-${t.priority} h-100 shadow-sm">
          <div class="card-body d-flex flex-column">
            <div class="d-flex justify-content-between align-items-start mb-2">
              <h6 class="card-title mb-0 fw-bold">${t.title}</h6>
              ${statusBadges[t.status] || ''}
            </div>
            <p class="card-text text-muted small flex-grow-1">${t.description || ''}</p>
            <div class="small text-muted mb-3">
              Priority: <strong class="text-capitalize">${t.priority}</strong>
              ${t.due_date ? ` | Due: ${t.due_date.split('T')[0]}` : ''}
            </div>
            <div class="d-flex gap-1 flex-wrap">
              <button class="btn btn-sm btn-outline-primary edit-task-btn" data-id="${t.id}">Edit</button>
              <button class="btn btn-sm btn-outline-info comments-btn" data-id="${t.id}" data-title="${t.title}">Comments</button>
              <button class="btn btn-sm btn-outline-danger delete-task-btn" data-id="${t.id}">Delete</button>
            </div>
          </div>
        </div>
      </div>`
    )
    .join('');

  document.querySelectorAll('.edit-task-btn').forEach((btn) =>
    btn.addEventListener('click', () => openEditTask(Number(btn.dataset.id)))
  );
  document.querySelectorAll('.delete-task-btn').forEach((btn) =>
    btn.addEventListener('click', () => deleteTask(Number(btn.dataset.id)))
  );
  document.querySelectorAll('.comments-btn').forEach((btn) =>
    btn.addEventListener('click', () => openComments(Number(btn.dataset.id), btn.dataset.title))
  );
}

// Project Form Submit (Create / Update)
document.getElementById('projectForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('editProjectId').value;
  const title = document.getElementById('projectTitleInput').value;
  const description = document.getElementById('projectDescInput').value;

  const url = id ? `/api/projects/${id}` : '/api/projects';
  const method = id ? 'PUT' : 'POST';

  const res = await apiFetch(url, {
    method,
    body: JSON.stringify({ title, description }),
  });

  if (res.ok) {
    const saved = await res.json();
    projectModal.hide();
    document.getElementById('projectForm').reset();
    document.getElementById('editProjectId').value = '';
    await loadProjects();
    selectProject(saved.id);
  }
});

document.getElementById('editProjectBtn').addEventListener('click', () => {
  if (!activeProject) return;
  document.getElementById('projectModalTitle').textContent = 'Edit Project';
  document.getElementById('editProjectId').value = activeProject.id;
  document.getElementById('projectTitleInput').value = activeProject.title;
  document.getElementById('projectDescInput').value = activeProject.description || '';
  projectModal.show();
});

document.getElementById('deleteProjectBtn').addEventListener('click', async () => {
  if (!activeProject || !confirm('Delete this project and all its tasks?')) return;
  const res = await apiFetch(`/api/projects/${activeProject.id}`, { method: 'DELETE' });
  if (res.ok) {
    activeProject = null;
    document.getElementById('projectWorkspace').classList.add('d-none');
    document.getElementById('noProjectSelected').classList.remove('d-none');
    await loadProjects();
  }
});

// Task Form Submit
document.getElementById('openNewTaskBtn').addEventListener('click', () => {
  document.getElementById('taskModalTitle').textContent = 'New Task';
  document.getElementById('taskForm').reset();
  document.getElementById('editTaskId').value = '';
});

function openEditTask(taskId) {
  const task = tasks.find((t) => t.id === taskId);
  if (!task) return;
  document.getElementById('taskModalTitle').textContent = 'Edit Task';
  document.getElementById('editTaskId').value = task.id;
  document.getElementById('taskTitleInput').value = task.title;
  document.getElementById('taskDescInput').value = task.description || '';
  document.getElementById('taskStatusInput').value = task.status;
  document.getElementById('taskPriorityInput').value = task.priority;
  document.getElementById('taskDueDateInput').value = task.due_date ? task.due_date.split('T')[0] : '';
  taskModal.show();
}

document.getElementById('taskForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('editTaskId').value;
  const payload = {
    project_id: activeProject.id,
    title: document.getElementById('taskTitleInput').value,
    description: document.getElementById('taskDescInput').value,
    status: document.getElementById('taskStatusInput').value,
    priority: document.getElementById('taskPriorityInput').value,
    due_date: document.getElementById('taskDueDateInput').value || null,
  };

  const url = id ? `/api/tasks/${id}` : '/api/tasks';
  const method = id ? 'PUT' : 'POST';

  const res = await apiFetch(url, {
    method,
    body: JSON.stringify(payload),
  });

  if (res.ok) {
    taskModal.hide();
    await loadTasks(activeProject.id);
    await loadProjects();
  }
});

async function deleteTask(taskId) {
  if (!confirm('Delete this task?')) return;
  const res = await apiFetch(`/api/tasks/${taskId}`, { method: 'DELETE' });
  if (res.ok) {
    await loadTasks(activeProject.id);
    await loadProjects();
  }
}

// Comments
async function openComments(taskId, taskTitle) {
  document.getElementById('commentsModalTitle').textContent = `Comments: ${taskTitle}`;
  document.getElementById('commentTaskId').value = taskId;
  await loadComments(taskId);
  commentsModal.show();
}

async function loadComments(taskId) {
  const res = await apiFetch(`/api/tasks/${taskId}/comments`);
  const comments = await res.json();
  const list = document.getElementById('commentsList');
  if (comments.length === 0) {
    list.innerHTML = '<p class="text-muted small">No comments yet.</p>';
    return;
  }
  list.innerHTML = comments
    .map(
      (c) => `
      <div class="border-bottom pb-2 mb-2">
        <div class="d-flex justify-content-between small">
          <strong>${c.username}</strong>
          <span class="text-muted">${new Date(c.created_at).toLocaleString()}</span>
        </div>
        <div class="small">${c.content}</div>
      </div>`
    )
    .join('');
}

document.getElementById('commentForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const taskId = document.getElementById('commentTaskId').value;
  const content = document.getElementById('commentInput').value;
  const res = await apiFetch(`/api/tasks/${taskId}/comments`, {
    method: 'POST',
    body: JSON.stringify({ content }),
  });
  if (res.ok) {
    document.getElementById('commentInput').value = '';
    await loadComments(taskId);
  }
});

document.getElementById('statusFilter').addEventListener('change', renderTasks);
document.getElementById('searchInput').addEventListener('input', renderTasks);

loadProjects();
