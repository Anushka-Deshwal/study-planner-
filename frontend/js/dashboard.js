document.addEventListener("DOMContentLoaded", () => {

    const taskList = document.getElementById("taskList");
    const todayTasks = document.getElementById("todayTasks");

    if (!taskList || !todayTasks) return;

    let selectedDay = "Monday";

    const today = new Date();
    const dateLabel = document.getElementById("currentDate");

    if (dateLabel) {
        dateLabel.textContent = today.toLocaleDateString("en-IN", {
            weekday: "long",
            day: "2-digit",
            month: "long",
            year: "numeric"
        }).toUpperCase();
    }

    function renderDashboard() {
        const data = getDB();
        const tasks = data.tasks || [];
        const subjects = data.subjects || [];

        const completed = tasks.filter(task => task.done).length;
        const pending = tasks.length - completed;

        const percentage = tasks.length ?
            Math.round(completed / tasks.length * 100) :
            0;

        document.getElementById("welcomeName").textContent =
            data.profile?.name || "Scholar";

        document.getElementById("subjectCount").textContent =
            subjects.length;

        document.getElementById("completedCount").textContent =
            completed;

        document.getElementById("completionRate").textContent =
            percentage + "%";

        document.getElementById("progressPercent").textContent =
            percentage + "%";

        document.getElementById("progressCircle").style.setProperty(
            "--progress",
            percentage * 3.6 + "deg"
        );

        document.getElementById("legendCompleted").textContent =
            completed;

        document.getElementById("legendPending").textContent =
            pending;

        document.getElementById("legendTotal").textContent =
            tasks.length;

        document.getElementById("streakCount").textContent =
            data.streak || 0;

        renderTaskList(tasks);
        renderDayTasks(tasks);
    }

    function renderTaskList(tasks) {
        taskList.innerHTML = "";

        if (!tasks.length) {
            taskList.innerHTML =
                '<div class="empty-state">Your focus list is waiting for its first task ♡</div>';
            return;
        }

        tasks.forEach(task => {
            const row = document.createElement("div");
            row.className = "task-row" + (task.done ? " done" : "");

            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.checked = Boolean(task.done);
            checkbox.setAttribute("aria-label", "Complete " + task.title);

            const label = document.createElement("label");
            label.textContent = task.title;

            const subject = document.createElement("small");
            subject.textContent = task.subject || "Personal";

            checkbox.addEventListener("change", () => {
                const data = getDB();
                const current = data.tasks.find(item => item.id === task.id);

                if (!current) return;

                if (checkbox.checked && !current.done) {
                    current.done = true;
                    data.stars = (data.stars || 0) + 1;
                    data.streak = data.streak || 1;
                    saveDB(data);

                    document.getElementById("yayOverlay").classList.add("show");
                } else {
                    current.done = false;
                    saveDB(data);
                }

                renderDashboard();
            });

            row.append(checkbox, label, subject);
            taskList.appendChild(row);
        });
    }

    function renderDayTasks(tasks) {
        todayTasks.innerHTML = "";

        const dayTasks = tasks.filter(task => task.day === selectedDay);

        if (!dayTasks.length) {
            todayTasks.innerHTML =
                `<div class="empty-state">No tasks planned for ${esc(selectedDay)}. Add a little goal ♡</div>`;
            return;
        }

        dayTasks.forEach(task => {
            const row = document.createElement("div");
            row.className = "schedule-task";

            const subject = document.createElement("span");
            subject.className = "subject-pill";
            subject.textContent = task.subject || "Study";

            const title = document.createElement("strong");
            title.textContent = task.title;

            const time = document.createElement("span");
            time.className = "task-time";
            time.textContent = "◷ " + (task.time || "Time not set");

            const status = document.createElement("span");
            status.className = "status-pill";
            status.textContent = task.done ? "✓ Completed" : "○ Pending";

            row.append(subject, title, time, status);
            todayTasks.appendChild(row);
        });
    }

    document.querySelectorAll(".day-button").forEach(button => {
        button.addEventListener("click", () => {
            document.querySelectorAll(".day-button").forEach(item =>
                item.classList.remove("active")
            );

            button.classList.add("active");
            selectedDay = button.dataset.day;
            renderDashboard();
        });
    });

    document.getElementById("quickTaskForm").addEventListener("submit", event => {
        event.preventDefault();

        const input = document.getElementById("quickTaskInput");
        const title = input.value.trim();

        if (!title) return;

        const data = getDB();

        data.tasks.push({
            id: uid(),
            title,
            subject: "",
            day: selectedDay,
            time: "",
            done: false
        });

        saveDB(data);
        input.value = "";
        renderDashboard();
    });

    document.getElementById("yayOkay").addEventListener("click", () => {
        document.getElementById("yayOverlay").classList.remove("show");
    });

    renderDashboard();
});