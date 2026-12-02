(function() {
        "use strict";

        const API = window.StudySyncAPI;
        const Pages = window.StudySyncPages;

        const app = document.getElementById("app") ||
            document.getElementById("pageContent");

        const page = document.body.dataset.page ||
            location.pathname.split("/").pop().replace(".html", "");

        if (!API || !Pages || !app) {
            console.error("StudySync: Required files or app container missing.");
            if (app) {
                app.innerHTML = `
        <div class="error-message">
          <h2>StudySync could not load.</h2>
          <p>Check that api.js, pages.js and app.js are linked correctly.</p>
        </div>
      `;
            }
            return;
        }

        const navigation = [
            ["dashboard", "Dashboard", "🏠", "dashboard.html"],
            ["subjects", "My Subjects", "📚", "subjects.html"],
            ["planner", "Study Planner", "🗓️", "planner.html"],
            ["ai-planner", "AI Planner", "✨", "ai-planner.html"],
            ["progress", "Progress", "📈", "progress.html"],
            ["deadlines", "Deadlines", "⏰", "deadlines.html"],
            ["achievements", "Achievements", "🏆", "achievements.html"],
            ["profile", "My Profile", "🌸", "avatar.html"],
            ["profile", "Profile", "👤", "profile.html"],
            ["settings", "Settings", "⚙️", "settings.html"]
        ];

        function getData() {
            return API.get();
        }

        function render() {
            const data = getData();

            document.body.dataset.theme = data.settings.theme || "light";

            const pageRenderer = Pages[page];

            if (typeof pageRenderer !== "function") {
                app.innerHTML = `
        <div class="error-message">
          <h2>Page not found</h2>
          <p>The page "${page}" does not have a renderer yet.</p>
          <a href="dashboard.html">Go to Dashboard</a>
        </div>
      `;
                return;
            }

            app.innerHTML = `
      <div class="app-layout">
        <aside class="sidebar">
          <div class="brand">
            <span class="brand-icon">✦</span>
            <span>StudySync</span>
          </div>

          <p class="sidebar-label">MENU</p>

          <nav class="sidebar-nav">
            ${navigation.map(item => `
              <a
                class="nav-link ${page === item[0] ? "active" : ""}"
                href="${item[3]}"
              >
                <span class="nav-icon">${item[2]}</span>
                <span>${item[1]}</span>
              </a>
            `).join("")}
          </nav>

          <div class="sidebar-footer">
            <span class="sidebar-quote-mark">“</span>
            <strong>Dream it.<br>Plan it.<br>Achieve it.</strong>
            <span class="sidebar-quote-heart">♡</span>
          </div>
        </aside>

        <main class="main-area">
          <div class="topbar ${page === "dashboard" ? "dashboard-topbar" : ""}">
            ${page === "dashboard" ? `
              <label class="dashboard-search">
                <span aria-hidden="true">⌕</span>
                <input type="search" placeholder="Search subjects, tasks..."
                  aria-label="Search dashboard items" data-dashboard-search>
              </label>
            ` : "<span>My Study Space</span>"}
            <div class="topbar-actions">
              <span class="topbar-user">
                ${escapeHTML(data.profile.name || "Student")}
              </span>
              <span class="topbar-avatar" aria-hidden="true">
                ${escapeHTML(data.profile.avatar || "😊")}
              </span>
            </div>
          </div>

          <div class="page-wrapper">
            ${pageRenderer(data)}
          </div>
        </main>
      </div>
    `;

    fillProfileFields(data);
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function fillProfileFields(data) {
    const profileForm = app.querySelector(
      '[data-form="profile"]'
    );

    if (!profileForm) return;

    profileForm.elements.name.value = data.profile.name || "";
    profileForm.elements.email.value = data.profile.email || "";
  }

  function formValues(form) {
    const values = {};

    new FormData(form).forEach((value, key) => {
      values[key] = value;
    });

    return values;
  }

  // FORM SUBMISSIONS
  app.addEventListener("submit", function (event) {
    const form = event.target.closest("form[data-form]");
    if (!form) return;

    event.preventDefault();

    const type = form.dataset.form;
    const values = formValues(form);

    try {
      if (type === "subject") {
        if (!values.name.trim()) return;

        API.createSubject({
          name: values.name.trim(),
          description: values.description || ""
        });
      }

      if (type === "task") {
        if (!values.title.trim()) return;

        API.createTask({
          title: values.title.trim(),
          subjectId: values.subjectId || "",
          dueDate: values.dueDate || ""
        });
      }

      if (type === "deadline") {
        if (!values.title.trim() || !values.date) return;

        API.createDeadline({
          title: values.title.trim(),
          date: values.date
        });
      }

      if (type === "profile") {
        API.updateProfile({
          name: values.name.trim(),
          email: values.email.trim()
        });
      }

      if (type === "settings") {
        API.updateSettings({
          theme: values.theme,
          notifications: form.elements.notifications.checked
        });
        if (values.avatar) {
          API.updateProfile({ avatar: values.avatar });
        }
      }

      render();
    } catch (error) {
      console.error("Could not save form:", error);
      alert("Something went wrong while saving. Please try again.");
    }
  });

  // BUTTON ACTIONS
  app.addEventListener("click", function (event) {
    const button = event.target.closest("[data-action]");
    if (!button) return;

    const action = button.dataset.action;
    const id = button.dataset.id;

    try {
      switch (action) {
        case "complete-task": {
          const task = API.getTasks().find(t => t.id === id);

          if (task) {
            API.updateTaskStatus(
              id,
              task.status === "completed" ? "pending" : "completed"
            );
          }
          break;
        }

        case "delete-task":
          if (confirm("Delete this task?")) {
            API.deleteTask(id);
          }
          break;

        case "delete-subject":
          if (confirm("Delete this subject and its related tasks?")) {
            API.deleteSubject(id);
          }
          break;

        case "delete-deadline":
          if (confirm("Delete this deadline?")) {
            API.deleteDeadline(id);
          }
          break;

        case "generate-plan":
          API.generatePlan();
          alert("Your demo study plan has been generated!");
          break;

        case "export-data": {
          const backup = API.exportData();
          const blob = new Blob([backup], {
            type: "application/json"
          });

          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");

          link.href = url;
          link.download = "studysync-backup.json";
          link.click();

          URL.revokeObjectURL(url);
          break;
        }

        default:
          return;
      }

      render();
    } catch (error) {
      console.error("StudySync action failed:", error);
      alert("Action could not be completed. Please try again.");
    }
  });

  app.addEventListener("input", function (event) {
    const search = event.target.closest("[data-dashboard-search]");
    if (!search) return;

    const query = search.value.trim().toLocaleLowerCase();

    app.querySelectorAll(".dashboard-search-panel").forEach(panel => {
      const items = [...panel.querySelectorAll(".item")];
      let visibleItems = 0;

      items.forEach(item => {
        const matches = !query ||
          item.textContent.toLocaleLowerCase().includes(query);
        item.hidden = !matches;
        if (matches) visibleItems += 1;
      });

      const noMatches = panel.querySelector(".dashboard-search-empty");
      if (noMatches) {
        noMatches.hidden = !query || visibleItems > 0;
      }

      const emptyState = panel.querySelector(".empty-state");
      if (emptyState) {
        emptyState.hidden = !!query;
      }
    });
  });

  // REFRESH WHEN DATA CHANGES
  window.addEventListener("studysync:update", render);

  // REFRESH WHEN ANOTHER TAB CHANGES LOCAL STORAGE
  window.addEventListener("storage", function (event) {
    if (event.key === "studysync_data_v1") {
      location.reload();
    }
  });

  render();

})();