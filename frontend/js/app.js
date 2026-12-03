(function () {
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
                <div class="error-message" role="alert">
                    <h2>StudySync could not load.</h2>
                    <p>Check that config.js, api.js, pages.js and app.js are linked correctly.</p>
                </div>
            `;
        }
        return;
    }

    const navigation = [
        ["dashboard", "Dashboard", "🏠", "dashboard.html"],
        ["subjects", "My Subjects", "📚", "subjects.html"],
        ["planner", "Study Planner", "🗓️", "planner.html"],
        ["ai-planner", "Weekly Plan", "✨", "ai-planner.html"],
        ["progress", "Progress", "📈", "progress.html"],
        ["deadlines", "Deadlines", "⏰", "deadlines.html"],
        ["achievements", "Achievements", "🏆", "achievements.html"],
        ["profile", "My Profile", "🌸", "avatar.html"],
        ["settings", "Settings", "⚙️", "settings.html"]
    ];

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    function render() {
        const data = API.get();
        document.body.dataset.theme = data.settings.theme || "light";

        const pageRenderer = Pages[page];
        if (typeof pageRenderer !== "function") {
            app.innerHTML = `
                <div class="error-message">
                    <h2>Page not found</h2>
                    <p>The page "${escapeHTML(page)}" does not have a renderer yet.</p>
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
                            <a class="nav-link ${page === item[0] ? "active" : ""}"
                               href="${item[3]}">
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
                            <span class="topbar-user">${escapeHTML(data.profile.name || "Student")}</span>
                            <span class="topbar-avatar" aria-hidden="true">${escapeHTML(data.profile.avatar || "😊")}</span>
                            <button class="sign-out-button" type="button" data-action="logout">Sign out</button>
                        </div>
                    </div>
                    <div class="page-wrapper">${pageRenderer(data)}</div>
                </main>
            </div>
        `;

        const profileForm = app.querySelector('[data-form="profile"]');
        if (profileForm) {
            profileForm.elements.name.value = data.profile.name || "";
            profileForm.elements.email.value = data.profile.email || "";
        }
    }

    function formValues(form) {
        const values = {};
        new FormData(form).forEach((value, key) => {
            if (Object.prototype.hasOwnProperty.call(values, key)) {
                values[key] = Array.isArray(values[key]) ?
                    [...values[key], value] :
                    [values[key], value];
            } else {
                values[key] = value;
            }
        });
        return values;
    }

    app.addEventListener("submit", async event => {
        const form = event.target.closest("form[data-form]");
        if (!form) return;
        event.preventDefault();

        const values = formValues(form);
        const type = form.dataset.form;

        try {
            if (type === "subject") {
                await API.createSubject({
                    name: String(values.name || "").trim(),
                    priority: values.priority || "medium"
                });
            } else if (type === "quick-task") {
                await API.createQuickTask({
                    title: String(values.title || "").trim(),
                    dueDate: values.dueDate || null
                });
            } else if (type === "task") {
                if (!values.subjectId) {
                    alert("Choose a subject for this topic.");
                    return;
                }
                await API.createTopic({
                    title: String(values.title || "").trim(),
                    subjectId: values.subjectId,
                    estimatedMinutes: values.estimatedMinutes,
                    difficulty: values.difficulty || "medium",
                    dueDate: values.dueDate || null
                });
            } else if (type === "availability") {
                const selectedDays = Array.isArray(values.days) ?
                    values.days :
                    values.days ? [values.days] : [];
                if (!selectedDays.length) {
                    alert("Choose at least one study day.");
                    return;
                }
                await API.saveAvailability(selectedDays.map(day => ({
                    day_of_week: day,
                    start_time: values.start_time,
                    end_time: values.end_time,
                    break_minutes: Number(values.break_minutes)
                })));
            } else if (type === "generate-plan") {
                const result = await API.generatePlan(
                    values.week_start,
                    values.replace_existing === "on"
                );
                const unplanned = result.unplanned_topic_ids || [];
                alert(unplanned.length ?
                    `Schedule created. ${unplanned.length} topic(s) could not fit before their deadlines.` :
                    "Your weekly study schedule is ready.");
            } else if (type === "profile") {
                await API.updateProfile({
                    name: String(values.name || "").trim(),
                    email: String(values.email || "").trim()
                });
            } else if (type === "settings") {
                API.updateSettings({
                    theme: values.theme,
                    notifications: form.elements.notifications.checked,
                    avatar: values.avatar || API.getProfile().avatar
                });
            }
        } catch (error) {
            console.error("Could not save form:", error);
            alert(error.message || "Something went wrong while saving. Please try again.");
        }
    });

    app.addEventListener("change", async event => {
        const checkbox = event.target.closest("[data-task-status]");
        if (!checkbox) return;

        checkbox.disabled = true;
        try {
            await API.updateTaskStatus(
                checkbox.dataset.id,
                checkbox.checked ? "completed" : "pending"
            );
        } catch (error) {
            console.error("Could not update task status:", error);
            alert(error.message || "Task status could not be updated. Please try again.");
            render();
        }
    });

    app.addEventListener("click", async event => {
        const button = event.target.closest("[data-action]");
        if (!button) return;

        const action = button.dataset.action;
        const id = button.dataset.id;
        try {
            switch (action) {
                case "delete-task":
                    if (confirm("Delete this scheduled study session?")) {
                        await API.deleteTask(id);
                    }
                    break;
                case "delete-subject":
                    if (confirm("Delete this subject and all its topics and sessions?")) {
                        await API.deleteSubject(id);
                    }
                    break;
                case "delete-deadline":
                    if (confirm("Delete this deadline and its topic?")) {
                        await API.deleteTopic(id);
                    }
                    break;
                case "delete-topic":
                    if (confirm("Delete this topic and its scheduled sessions?")) {
                        await API.deleteTopic(id);
                    }
                    break;
                case "logout":
                    API.logout();
                    location.href = "auth.html";
                    return;
                case "export-data": {
                    const blob = new Blob([API.exportData()], {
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
                case "reload":
                    await start();
                    return;
                default:
                    return;
            }
        } catch (error) {
            console.error("StudySync action failed:", error);
            alert(error.message || "Action could not be completed. Please try again.");
        }
    });

    app.addEventListener("input", event => {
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
            if (noMatches) noMatches.hidden = !query || visibleItems > 0;
            const emptyState = panel.querySelector(".empty-state");
            if (emptyState) emptyState.hidden = !!query;
        });
    });

    async function start() {
        try {
            if (!await API.initialize()) {
                location.href = "auth.html";
                return;
            }
            render();
        } catch (error) {
            console.error("StudySync could not load account data:", error);
            app.innerHTML = `
                <div class="error-message" role="alert">
                    <h2>StudySync could not load your account.</h2>
                    <p>${escapeHTML(error.message)}</p>
                    <button type="button" class="btn" data-action="reload">Try again</button>
                </div>
            `;
        }
    }

    window.addEventListener("studysync:update", render);
    window.addEventListener("studysync:unauthorized", () => {
        API.logout();
        location.href = "auth.html";
    });
    window.addEventListener("storage", event => {
        if (event.key === "studysync_preferences_v1") {
            location.reload();
        }
    });

    start();
})();
