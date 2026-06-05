const noteForm = document.getElementById("noteForm");
const titleInput = document.getElementById("title");
const contentInput = document.getElementById("content");
const notesList = document.getElementById("notesList");
const notesCount = document.getElementById("notesCount");
const statusBadge = document.getElementById("statusBadge");

async function fetchHealth() {
  try {
    const res = await fetch("/api/health");
    const data = await res.json();

    statusBadge.textContent =
      data.storage === "postgresql" ? "PostgreSQL mode" : "Local demo mode";

    statusBadge.className =
      data.storage === "postgresql"
        ? "badge rounded-pill text-bg-success"
        : "badge rounded-pill text-bg-warning";
  } catch {
    statusBadge.textContent = "Server error";
    statusBadge.className = "badge rounded-pill text-bg-danger";
  }
}

function formatDate(value) {
  return new Date(value).toLocaleString();
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function renderNotes(notes) {
  notesCount.textContent = `${notes.length} note${notes.length === 1 ? "" : "s"}`;

  if (!notes.length) {
    notesList.innerHTML = `
      <div class="card border-0 shadow-sm empty-state">
        <div class="card-body p-4 text-center text-secondary">
          <h3 class="h5 mb-2">No notes yet</h3>
          <p class="mb-0">Add your first note to start building the app demo.</p>
        </div>
      </div>
    `;
    return;
  }

  notesList.innerHTML = notes
    .map(
      (note) => `
        <div class="card border-0 shadow-sm note-card">
          <div class="card-body p-4">
            <div class="d-flex justify-content-between align-items-start gap-3">
              <div>
                <h3 class="h4 mb-2">${escapeHtml(note.title)}</h3>
                <p class="text-secondary mb-3">${escapeHtml(note.content)}</p>
                <small class="text-muted">Created: ${formatDate(note.created_at)}</small>
              </div>
              <button class="btn btn-outline-danger btn-sm" onclick="deleteNote('${note.id}')">
                Delete
              </button>
            </div>
          </div>
        </div>
      `,
    )
    .join("");
}

async function loadNotes() {
  const res = await fetch("/api/notes");
  const notes = await res.json();
  renderNotes(notes);
}

noteForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const payload = {
    title: titleInput.value,
    content: contentInput.value,
  };

  const res = await fetch("/api/notes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    alert("Failed to add note");
    return;
  }

  noteForm.reset();
  await loadNotes();
});

async function deleteNote(id) {
  const res = await fetch(`/api/notes/${id}`, { method: "DELETE" });

  if (!res.ok) {
    alert("Failed to delete note");
    return;
  }

  await loadNotes();
}

fetchHealth();
loadNotes();
