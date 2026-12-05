const API = "https://dummyjson.com/todos";
const STORAGE_KEY = "taskflow-todos";
const MAX_SERVER_ID = 254;

let todos = [];
let filter = "all";

const $ = id => document.getElementById(id);

function setStatus(text, isError = false) {
  $("status").textContent = text;
  $("status").className = "status" + (isError ? " error" : "");
}

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(todos)); } catch {}
}

function loadSaved() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch { return null; }
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

async function apiGetTodos() {
  const skip = Math.floor(Math.random() * 30);
  const res = await fetch(`${API}?limit=5&skip=${skip}`);
  if (!res.ok) throw new Error("Не удалось загрузить задачи: " + res.status);
  const data = await res.json();
  return data.todos.map(t => ({ id: t.id, text: t.todo, completed: t.completed }));
}

async function apiAddTodo(text) {
  const res = await fetch(`${API}/add`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ todo: text, completed: false, userId: 1 })
  });
  if (!res.ok) throw new Error("Не удалось добавить задачу");
  return res.json();
}

async function apiUpdateTodo(id, completed) {
  if (id > MAX_SERVER_ID) return;
  const res = await fetch(`${API}/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ completed })
  });
  if (!res.ok) throw new Error("Не удалось обновить задачу");
}

async function apiDeleteTodo(id) {
  if (id > MAX_SERVER_ID) return;
  const res = await fetch(`${API}/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error("Не удалось удалить задачу");
}

function render() {
  const visible = todos.filter(t =>
    filter === "all" ? true : filter === "active" ? !t.completed : t.completed);

  const emptyText = { all: "Задач пока нет", active: "Все задачи выполнены 🎉", completed: "Выполненных задач нет" };

  $("list").innerHTML = visible.length === 0
    ? `<li class="empty">${emptyText[filter]}</li>`
    : visible.map(t => `
      <li class="${t.completed ? "done" : ""}" data-id="${t.id}">
        <button class="check" title="Отметить">${t.completed ? "✓" : ""}</button>
        <span>${escapeHtml(t.text)}</span>
        <button class="delete" title="Удалить">✕</button>
      </li>`).join("");

  const done = todos.filter(t => t.completed).length;
  const percent = todos.length ? Math.round(done / todos.length * 100) : 0;
  $("progressText").textContent = `${done} из ${todos.length}`;
  $("progressFill").style.width = percent + "%";
  $("counter").textContent = `Осталось задач: ${todos.length - done}`;
}

$("todoForm").addEventListener("submit", async e => {
  e.preventDefault();
  const text = $("todoInput").value.trim();
  if (!text) return;
  setStatus("Сохраняю...");
  try {
    const created = await apiAddTodo(text);
    const id = Math.max(MAX_SERVER_ID, created.id, ...todos.map(t => t.id)) + 1;
    todos.unshift({ id, text: created.todo, completed: false });
    save(); render();
    $("todoInput").value = "";
    setStatus("Задача добавлена (POST /todos/add)");
  } catch (err) { setStatus(err.message, true); }
});

$("list").addEventListener("click", async e => {
  const li = e.target.closest("li[data-id]");
  if (!li) return;
  const id = Number(li.dataset.id);
  const todo = todos.find(t => t.id === id);
  try {
    if (e.target.classList.contains("check")) {
      todo.completed = !todo.completed;
      save(); render();
      await apiUpdateTodo(id, todo.completed);
      setStatus(`Задача обновлена (PUT /todos/${id})`);
    } else if (e.target.classList.contains("delete")) {
      todos = todos.filter(t => t.id !== id);
      save(); render();
      await apiDeleteTodo(id);
      setStatus(`Задача удалена (DELETE /todos/${id})`);
    }
  } catch (err) { setStatus(err.message, true); }
});

document.querySelectorAll(".filters button").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filters button").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    filter = btn.dataset.filter;
    render();
  });
});

$("clearBtn").addEventListener("click", () => {
  const count = todos.filter(t => t.completed).length;
  todos = todos.filter(t => !t.completed);
  save(); render();
  setStatus(`Удалено выполненных задач: ${count}`);
});

async function loadFromApi() {
  setStatus("Загружаю задачи из API...");
  try {
    todos = await apiGetTodos();
    save(); render();
    setStatus("Задачи загружены из API (GET /todos)");
  } catch (err) {
    setStatus("Нет связи с API. Проверьте интернет и откройте файл в браузере.", true);
  }
}

$("reloadBtn").addEventListener("click", loadFromApi);

$("today").textContent = new Date().toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" });

const saved = loadSaved();
if (saved) { todos = saved; render(); }
else { render(); loadFromApi(); }