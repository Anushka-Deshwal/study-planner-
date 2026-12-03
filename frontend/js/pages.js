(function() {
        "use strict";

        const esc = value =>
            String(value ?? "").replace(/[&<>"']/g, char => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            })[char]);

        const empty = message => `
    <div class="empty-state">${esc(message)}</div>
  `;

        const button = (label, action) => `
    <button class="btn" type="button" data-action="${esc(action)}">
      ${esc(label)}
    </button>
  `;

        const panel = (title, content, action = "") => `
    <section class="panel">
      <div class="panel-heading">
        <h2>${esc(title)}</h2>
        ${action}
      </div>
      ${content}
    </section>
  `;

        const stat = (label, value, icon) => `
    <div class="stat">
      <div class="stat-icon">${icon}</div>
      <div>
        <p>${esc(label)}</p>
        <h2>${esc(value)}</h2>
      </div>
    </div>
  `;

        const subjectName = (data, id) => {
            const subject = (data.subjects || []).find(s => s.id === id);
            return subject ? subject.name : "General";
        };

        const allTasks = data => [
          ...(data.tasks || []),
          ...(data.quickTasks || [])
        ];

        const taskRows = (tasks, data, emptyMessage) => {
                if (!tasks || !tasks.length) {
                    return empty(emptyMessage || "No scheduled study tasks yet.");
                }

                return `
      <div class="item-list">
        ${tasks.map(task => `
          <div class="item">
            <div class="item-info">
              <strong>${esc(task.title)}</strong>
              <p>${esc(subjectName(data, task.subjectId))}</p>
              <small>${esc(task.dueDate || "No date")}${task.time ? ` · ${esc(task.time)}` : ""}</small>
            </div>

            <div class="item-actions">
              <label class="task-toggle">
              <input class="task-status-checkbox" type="checkbox"
                data-task-status data-id="${esc(task.id)}"
                ${task.status === "completed" ? "checked" : ""}
                aria-label="${task.status === "completed" ? "Mark as pending" : "Mark as completed"}: ${esc(task.title)}">
              <span class="status ${task.status === "completed" ? "done" : ""}">
                ${esc(task.status || "pending")}
              </span>
              </label>
              <button type="button" data-action="delete-task"
                data-id="${esc(task.id)}" title="Delete">×</button>
            </div>
          </div>
        `).join("")}
      </div>
    `;
  };

  const subjectRows = subjects => {
    if (!subjects || !subjects.length) {
      return empty("Add your first subject to get started.");
    }

    return `
      <div class="item-list">
        ${subjects.map(subject => `
          <div class="item">
            <div class="item-info">
              <strong>${esc(subject.name)}</strong>
              <p>${esc(subject.priority || "medium")} priority</p>
            </div>
            <button type="button" data-action="delete-subject"
              data-id="${esc(subject.id)}">Delete</button>
          </div>
        `).join("")}
      </div>
    `;
  };

  const topicRows = (topics, data) => {
    if (!topics || !topics.length) {
      return empty("Add a study topic to start building your plan.");
    }

    return `
      <div class="item-list">
        ${topics.map(topic => `
          <div class="item">
            <div class="item-info">
              <strong>${esc(topic.name)}</strong>
              <p>${esc(subjectName(data, topic.subjectId))} · ${esc(topic.estimatedMinutes)} min · ${esc(topic.difficulty)}</p>
              <small>${esc(topic.deadline || "No deadline")}</small>
            </div>
            <button type="button" data-action="delete-topic"
              data-id="${esc(topic.id)}" title="Delete topic">Delete</button>
          </div>
        `).join("")}
      </div>
    `;
  };

  const availabilityFields = availability => {
    const saved = availability || [];
    const selectedDays = new Set(saved.map(item => item.day_of_week));
    const first = saved[0] || {};
    return `
    <form data-form="availability">
      <fieldset class="availability-days">
        <legend>Study days</legend>
        ${["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"].map(day => `
          <label><input type="checkbox" name="days" value="${day}"
            ${selectedDays.has(day) ? "checked" : ""}> ${day[0].toUpperCase() + day.slice(1)}</label>
        `).join("")}
      </fieldset>
      <div class="form-grid">
        <label class="form-field"><span>Start time</span>
          <input type="time" name="start_time" value="${esc(first.start_time ? first.start_time.slice(0, 5) : "")}" required>
        </label>
        <label class="form-field"><span>End time</span>
          <input type="time" name="end_time" value="${esc(first.end_time ? first.end_time.slice(0, 5) : "")}" required>
        </label>
        <label class="form-field"><span>Break between sessions (minutes)</span>
          <input type="number" name="break_minutes" min="0" max="120" step="1"
            value="${esc(first.break_minutes ?? 10)}" required>
        </label>
      </div>
      <p class="helper-text">Saving replaces your weekly availability with the selected days and this time window.</p>
      <button class="btn" type="submit">Save weekly availability</button>
    </form>
  `;
  };

  const defaultWeekStart = () => {
    const date = new Date();
    date.setDate(date.getDate() + 7 - ((date.getDay() + 6) % 7));
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const deadlineRows = deadlines => {
    if (!deadlines || !deadlines.length) {
      return empty("No deadlines added yet. You're all caught up! 🌷");
    }

    return `
      <div class="item-list">
        ${deadlines.map(deadline => `
          <div class="item">
            <div class="item-info">
              <strong>${esc(deadline.title)}</strong>
              <p>${esc(deadline.date || "Date not set")}</p>
            </div>
            <button type="button" data-action="delete-deadline"
              data-id="${esc(deadline.id)}">Delete</button>
          </div>
        `).join("")}
      </div>
    `;
  };

  const subjectOptions = subjects => `
    <option value="">Select subject</option>
    ${(subjects || []).map(subject => `
      <option value="${esc(subject.id)}">${esc(subject.name)}</option>
    `).join("")}
  `;

  const formField = (label, name, type = "text", required = true) => `
    <label class="form-field">
      <span>${esc(label)}</span>
      <input type="${esc(type)}" name="${esc(name)}"
        ${type === "number" ? 'min="1" max="10080" step="1"' : ""}
        ${required ? "required" : ""}>
    </label>
  `;

  // CSS-ONLY GIRL ILLUSTRATION
  const studyGirl = () => `
    <div class="hero-illustration">
      <div class="study-scene">

        <span class="scene-star star-one">✦</span>
        <span class="scene-star star-two">♡</span>
        <span class="scene-star star-three">✧</span>

        <div class="girl">
          <div class="girl-hair">
            <div class="hair-bun"></div>
            <div class="hair-side left"></div>
            <div class="hair-side right"></div>
          </div>

          <div class="girl-face">
            <div class="girl-eye left"></div>
            <div class="girl-eye right"></div>
            <div class="girl-glasses left"></div>
            <div class="girl-glasses right"></div>
            <div class="glasses-bridge"></div>
            <div class="girl-nose"></div>
            <div class="girl-smile"></div>
            <div class="girl-blush left"></div>
            <div class="girl-blush right"></div>
          </div>

          <div class="girl-neck"></div>

          <div class="girl-body">
            <div class="hoodie-string left"></div>
            <div class="hoodie-string right"></div>
            <div class="hoodie-pocket"></div>
          </div>

          <div class="girl-arm"></div>
          <div class="girl-hand"></div>
        </div>

        <div class="laptop">
          <div class="laptop-screen"><span>✿</span></div>
          <div class="laptop-base"></div>
        </div>

        <div class="study-books">
          <div></div><div></div><div></div>
        </div>

        <div class="study-mug">♡</div>
      </div>
    </div>
  `;

  const Pages = {

    // DASHBOARD
    dashboard(data) {
      const tasks = allTasks(data);
      const subjects = data.subjects || [];
      const deadlines = data.deadlines || [];

      const completed = tasks.filter(
        task => task.status === "completed"
      ).length;

      const pending = tasks.filter(
        task => task.status !== "completed"
      );

      const progress = tasks.length
        ? Math.round((completed / tasks.length) * 100)
        : 0;
      const name = data.profile?.name || "Student";

      return `
    <div class="page-content dashboard-page">

      <header class="hero premium-hero">
        <div class="hero-content">
          <span class="hero-greeting">Good to see you, ${esc(name)}! <span>✦</span></span>

          <h1>
            Study Smart,<br>
            Achieve More
          </h1>

          <p>
            Your personalized study space is ready.
            Take one small step toward your goals today.
          </p>

          <a href="planner.html" class="hero-button">
            Create My Plan <span>→</span>
          </a>
        </div>

        <div class="hero-art">
          <div class="art-glow"></div>
          <div class="art-orbit orbit-one"></div>
          <div class="art-orbit orbit-two"></div>

          <svg class="study-illustration" viewBox="0 0 460 360"
            role="img" aria-labelledby="study-art-title">
            <title id="study-art-title">A student studying at her laptop</title>
            <defs>
              <linearGradient id="hair-shine" x1="0" x2="1" y1="0" y2="1">
                <stop offset="0" stop-color="#765a76"/>
                <stop offset=".52" stop-color="#49384f"/>
                <stop offset="1" stop-color="#30283c"/>
              </linearGradient>
              <linearGradient id="skin-shade" x1="0" x2=".8" y1="0" y2="1">
                <stop offset="0" stop-color="#ffe4d2"/>
                <stop offset="1" stop-color="#eebda9"/>
              </linearGradient>
              <linearGradient id="sweater-shade" x1="0" x2="1" y1="0" y2="1">
                <stop offset="0" stop-color="#c9a9c4"/>
                <stop offset="1" stop-color="#92718e"/>
              </linearGradient>
              <linearGradient id="laptop-shade" x1="0" x2="1" y1="0" y2="1">
                <stop offset="0" stop-color="#eef0f6"/>
                <stop offset="1" stop-color="#b9bfd0"/>
              </linearGradient>
              <linearGradient id="headphone-shade" x1="0" x2="1" y1="0" y2="1">
                <stop offset="0" stop-color="#ead6e5"/>
                <stop offset="1" stop-color="#aa82a6"/>
              </linearGradient>
            </defs>

            <ellipse cx="243" cy="334" rx="164" ry="15" fill="#77678e" opacity=".12"/>

            <path d="M137 326c8-65 28-104 73-122l39-10 48 11c49 15 71 59 83 121z"
              fill="url(#sweater-shade)"/>
            <path d="M208 181h67v53c-18 17-49 16-67 0z" fill="url(#skin-shade)"/>
            <path d="M157 144C133 72 176 12 235 12c63 0 99 60 74 132"
              fill="none" stroke="#765771" stroke-width="14" stroke-linecap="round"/>
            <path d="M157 144C133 72 176 12 235 12c63 0 99 60 74 132"
              fill="none" stroke="url(#headphone-shade)" stroke-width="9" stroke-linecap="round"/>
            <path d="M153 104c-5-53 27-87 82-87 60 0 94 37 87 98l-8 80c-4 42-38 78-80 78-40 0-75-34-80-76z"
              fill="url(#hair-shine)"/>
            <rect x="144" y="115" width="31" height="62" rx="14"
              fill="#aa82a6" stroke="#765771" stroke-width="4"/>
            <rect x="149" y="123" width="19" height="46" rx="9" fill="#ead6e5"/>
            <rect x="295" y="115" width="31" height="62" rx="14"
              fill="#aa82a6" stroke="#765771" stroke-width="4"/>
            <rect x="302" y="123" width="18" height="46" rx="9" fill="#ead6e5"/>
            <path d="M174 91c0-43 26-67 63-67 43 0 68 27 68 68v75c0 39-27 68-65 68-39 0-66-30-66-69z"
              fill="url(#skin-shade)"/>

            <path d="M169 102c-2-50 24-76 65-77 38-1 67 19 75 55-17-13-34-19-52-19-20 0-35 7-51 20-10 8-22 15-37 21z"
              fill="url(#hair-shine)"/>
            <path d="M169 101c-15 28-10 90-1 126 7 28 22 48 39 61-28-6-52-26-63-58-11-34-12-93 1-129 5-15 14-28 27-39z"
              fill="url(#hair-shine)"/>
            <path d="M297 76c18 20 24 48 22 82-2 42-14 84-37 108 31-10 48-32 56-67 9-43 4-99-14-127-7-11-16-20-27-27z"
              fill="url(#hair-shine)"/>
            <path d="M177 85c19-10 30-29 44-39-5 25-16 42-34 54-7 5-13 9-20 13 0-10 3-20 10-28z"
              fill="#5b4565"/>
            <path d="M169 103c2-42 27-72 62-77 35-5 65 16 75 51-16-13-31-18-45-15-19 4-28 22-44 32-14 9-29 11-48 9z"
              fill="#644b6a"/>
            <path d="M218 32c-5 20-18 37-39 49m73-49c-2 17 4 29 17 40"
              fill="none" stroke="#887092" stroke-width="3" stroke-linecap="round" opacity=".72"/>
            <path d="M298 98c8-11 20-11 27-2-2 12-12 18-25 15z"
              fill="#c6a2bd" stroke="#80627c" stroke-width="2"/>
            <circle cx="310" cy="104" r="3" fill="#fff5fb"/>

            <path d="M174 144c7 11 18 11 25 0" fill="none" stroke="#594754" stroke-width="3.5" stroke-linecap="round"/>
            <path d="M261 144c7 11 18 11 25 0" fill="none" stroke="#594754" stroke-width="3.5" stroke-linecap="round"/>
            <path d="M177 145l-4 2m12 7-1 4m11-7 4 2m64-6 4 2m8 11 1 4m9-14 4 2"
              fill="none" stroke="#594754" stroke-width="2" stroke-linecap="round"/>
            <path d="M230 151c-2 12-8 23-5 27 2 3 6 4 10 2" fill="none" stroke="#cf947f" stroke-width="2.5" stroke-linecap="round"/>
            <path d="M215 190c9 12 22 12 32-1" fill="none" stroke="#a96372" stroke-width="3" stroke-linecap="round"/>
            <path d="M221 197c5 2 11 2 16-1" fill="none" stroke="#d88f91" stroke-width="1.5" stroke-linecap="round"/>
            <ellipse cx="174" cy="177" rx="11" ry="5.5" fill="#e99ea4" opacity=".42"/>
            <ellipse cx="288" cy="177" rx="11" ry="5.5" fill="#e99ea4" opacity=".42"/>

            <path d="M171 228c20 17 42 23 62 23 23 0 46-8 65-25l-5 38c-16 21-40 34-65 34-27 0-50-12-67-34z"
              fill="#513e59"/>
            <path d="M192 227c13 11 25 15 40 15 16 0 30-5 43-16l-12 34c-9 10-19 15-31 15-13 0-24-5-33-15z"
              fill="#c6a2bd"/>
            <path d="M161 275c-9 15-18 31-21 49l26 7 39-47-10-25z"
              fill="url(#skin-shade)"/>
            <path d="M310 273c14 13 27 29 36 48l-23 13-51-43 13-25z"
              fill="url(#skin-shade)"/>
            <path d="M170 300c12-10 25-16 38-20M294 280c14 5 25 12 36 22"
              fill="none" stroke="#dfaa98" stroke-width="3" stroke-linecap="round"/>

            <path d="M112 224l220-31 16 103-227 34z" fill="#9298aa" stroke="#798093" stroke-width="3"/>
            <path d="M120 229l205-29 13 91-211 32z" fill="url(#laptop-shade)"/>
            <path d="M133 239l180-26 9 65-182 27z" fill="#d9dce6" opacity=".55"/>
            <path d="M221 268l15-3 14 4-15 3z" fill="#8f91a0" opacity=".75"/>
            <path d="M120 330l228-34 51 24-229 38z" fill="#aeb4c4" stroke="#858b9d" stroke-width="2.5"/>
            <path d="M135 330l210-31 30 14-211 34z" fill="url(#laptop-shade)"/>
            <path d="M151 331l186-28m-171 33 184-28m-165 33 160-24"
              fill="none" stroke="#9ca2b2" stroke-width="1.3" opacity=".8"/>
            <path d="M177 326l9 3m9-6 9 3m9-6 9 3m9-6 9 3m9-6 9 3m9-6 9 3m9-6 9 3m9-6 9 3"
              fill="none" stroke="#8990a2" stroke-width="1.2" stroke-linecap="round"/>
            <path d="M212 339l26-4 12 3-26 5z" fill="#a2a7b6"/>
            <path d="M192 328c8-6 17-8 26-8l13 6-16 7c-8 2-17 1-23-5z"
              fill="url(#skin-shade)" stroke="#d7a492" stroke-width="1"/>
            <path d="M257 318c8-5 17-7 25-6l12 6-16 7c-8 2-16 1-21-4z"
              fill="url(#skin-shade)" stroke="#d7a492" stroke-width="1"/>
            <path d="M253 326h45" stroke="#c5a36d" stroke-width="2" stroke-linecap="round" opacity=".45"/>
          </svg>

          <div class="floating-note note-one">✧ Focus</div>
          <div class="floating-note note-two">You've got this! ♡</div>
          <div class="floating-star">✦</div>
        </div>
      </header>

      <div class="stats premium-stats">
        ${stat("Total Subjects", subjects.length, "📚")}
        ${stat("Study Tasks", tasks.length, "✓")}
        ${stat("Completion Rate", `${progress}%`, "◉")}
        ${stat("Pending Tasks", pending.length, "🔥")}
      </div>

      <div class="dashboard-grid">

        <section class="panel glass-panel tasks-panel dashboard-search-panel">
          <div class="panel-heading">
            <div>
              <span class="section-kicker">PLAN A LITTLE, ACHIEVE A LOT</span>
              <h2>My Study Tasks</h2>
            </div>
            <a href="planner.html" class="text-link">Full planner →</a>
          </div>

          ${taskRows(
            tasks.slice(0, 5),
            data,
            "No scheduled tasks yet. Add a topic and availability in Study Planner, then generate a weekly plan."
          )}
          <p class="dashboard-search-empty" hidden>No matching tasks found.</p>
        </section>

        <section class="panel glass-panel progress-panel">
          <div class="panel-heading">
            <div>
              <span class="section-kicker">YOUR PROGRESS</span>
              <h2>You're Doing Great!</h2>
            </div>
            <span class="gold-dot">✦</span>
          </div>

          <div class="progress-display">
            <div class="progress-circle premium-circle"
              style="--progress:${progress}%">
              <strong>${progress}%</strong>
            </div>

            <div class="progress-legend">
              <span><i class="legend-dot completed-dot"></i> Completed <strong>${completed}</strong></span>
              <span><i class="legend-dot pending-dot"></i> Pending <strong>${pending.length}</strong></span>
            </div>
            <p class="progress-encouragement">${completed} of ${tasks.length} tasks complete. Keep it up! ✨</p>
          </div>
        </section>

      </div>

      <div class="dashboard-grid lower-grid">

        <section class="panel glass-panel dashboard-search-panel">
          <div class="panel-heading">
            <div>
              <span class="section-kicker">UP NEXT</span>
              <h2>Upcoming Deadlines</h2>
            </div>
            <a href="deadlines.html" class="text-link">View all →</a>
          </div>

          ${deadlineRows(deadlines.slice(0, 4))}
          <p class="dashboard-search-empty" hidden>No matching deadlines found.</p>
        </section>

        <section class="panel glass-panel dashboard-search-panel">
          <div class="panel-heading">
            <div>
              <span class="section-kicker">YOUR LEARNING SPACE</span>
              <h2>My Subjects</h2>
            </div>
            <a href="subjects.html" class="text-link">Explore →</a>
          </div>

          ${subjectRows(subjects.slice(0, 4))}
          <p class="dashboard-search-empty" hidden>No matching subjects found.</p>
        </section>

        <section class="panel glass-panel quick-actions-panel">
          <div class="panel-heading">
            <div>
              <span class="section-kicker">MAKE IT HAPPEN</span>
              <h2>Quick Actions</h2>
            </div>
            <span class="quick-actions-sparkle">✦</span>
          </div>
          <a class="quick-action" href="planner.html"><span>＋</span> Add a study task <b>→</b></a>
          <a class="quick-action" href="subjects.html"><span>📚</span> Organise subjects <b>→</b></a>
          <a class="quick-action" href="ai-planner.html"><span>✧</span> Build a study plan <b>→</b></a>
          <blockquote class="dashboard-quote">
            <span>“</span>
            Small steps every day lead to big results.
            <i>Keep going ♡</i>
          </blockquote>
        </section>

      </div>

    </div>
      `;
    },

    // SUBJECTS
    subjects(data) {
      return `
        <div class="page-content">
          <header class="page-header">
            <span class="section-kicker">YOUR LEARNING SPACE</span>
            <h1>My Subjects <span>✿</span></h1>
            <p>Organise your subjects and make learning beautiful.</p>
          </header>

          ${panel("Add a Subject", `
            <form data-form="subject">
              ${formField("Subject Name", "name")}
              <label class="form-field">
                <span>Priority</span>
                <select name="priority">
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="low">Low</option>
                </select>
              </label>
              <button class="btn" type="submit">＋ Add Subject</button>
            </form>
          `)}

          ${panel("All Subjects", subjectRows(data.subjects))}
        </div>
      `;
    },

    // PLANNER
    planner(data) {
      return `
        <div class="page-content">
          <header class="page-header">
            <span class="section-kicker">MAKE EVERY DAY COUNT</span>
            <h1>Study Planner <span>✧</span></h1>
            <p>Plan your study sessions and stay consistent.</p>
          </header>

          <div class="planner-workflow-note">
            <p>Add a quick task below to get a checkbox immediately. Study topics become scheduled sessions after you save availability and generate a weekly plan.</p>
            <a href="ai-planner.html">Open Weekly Plan →</a>
          </div>

          ${panel("Add a Quick Task", `
            <form data-form="quick-task">
              ${formField("Task name", "title")}
              ${formField("Due date", "dueDate", "date", false)}
              <button class="btn" type="submit">＋ Add Task</button>
            </form>
          `)}

          ${panel(
            "My Tasks",
            taskRows(
              data.quickTasks,
              data,
              "No quick tasks yet. Add one above and its checkbox will appear here."
            )
          )}

          ${panel("Add a Study Topic", `
            <form data-form="task">
              ${formField("Topic Name", "title")}
              <label class="form-field">
                <span>Subject</span>
                <select name="subjectId" required>${subjectOptions(data.subjects)}</select>
              </label>
              ${formField("Estimated study time (minutes)", "estimatedMinutes", "number")}
              <label class="form-field">
                <span>Difficulty</span>
                <select name="difficulty">
                  <option value="medium">Medium</option>
                  <option value="easy">Easy</option>
                  <option value="hard">Hard</option>
                </select>
              </label>
              ${formField("Deadline", "dueDate", "date", false)}
              <button class="btn" type="submit">＋ Add Topic</button>
            </form>
          `)}

          ${panel("My Topics", topicRows(data.topics, data))}

          ${panel("Weekly Availability", availabilityFields(data.availability))}

          <p class="helper-text">
            Study sessions are created from your topics and availability on the Weekly Plan page.
          </p>
        </div>
      `;
    },

    // AI PLANNER
    "ai-planner"(data) {
      return `
        <div class="page-content">
          <header class="page-header">
            <span class="section-kicker">BASED ON YOUR TOPICS AND AVAILABILITY</span>
            <h1>Weekly Study Plan <span>✧</span></h1>
            <p>Build and review your study schedule for the week.</p>
          </header>

          ${panel("Create Your Study Plan", `
            <p>Build a weekly schedule from your topics, deadlines and saved availability.</p>
            <form data-form="generate-plan">
              <label class="form-field">
                <span>Monday of the week</span>
                <input type="date" name="week_start" value="${defaultWeekStart()}" required>
              </label>
              <label class="checkbox-field">
                <input type="checkbox" name="replace_existing">
                <span>Archive and replace an existing plan for this week</span>
              </label>
              <button class="btn" type="submit">Generate weekly plan</button>
            </form>
          `)}

          ${panel(
            "Scheduled Study Sessions",
            taskRows(
              data.tasks,
              data,
              "No sessions scheduled yet. Add topics and availability in Study Planner, then generate a plan above."
            )
          )}
          ${panel("Saved Weekly Plans", `
            ${data.schedules.length ? `
              <div class="item-list">
                ${data.schedules.map(schedule => `
                  <div class="item">
                    <div class="item-info">
                      <strong>Week of ${esc(schedule.weekStart)}</strong>
                      <p>${esc(schedule.status)}</p>
                    </div>
                  </div>
                `).join("")}
              </div>
            ` : empty("No weekly plans generated yet.")}
          `)}
        </div>
      `;
    },

    // PROGRESS
    progress(data) {
      const tasks = allTasks(data);
      const completed = tasks.filter(
        task => task.status === "completed"
      ).length;

      const remaining = tasks.length - completed;
      const percentage = tasks.length
        ? Math.round(completed / tasks.length * 100)
        : 0;

      return `
        <div class="page-content">
          <header class="page-header">
            <span class="section-kicker">LOOK HOW FAR YOU'VE COME</span>
            <h1>My Progress <span>✧</span></h1>
            <p>Every little step deserves to be celebrated.</p>
          </header>

          <div class="stats">
            ${stat("Total Tasks", tasks.length, "📝")}
            ${stat("Completed", completed, "🏆")}
            ${stat("Remaining", remaining, "⌛")}
          </div>

          ${panel("Your Overall Progress", `
            <div class="progress-display">
              <div class="progress-circle" style="--progress:${percentage}%">
                <strong>${percentage}%</strong>
              </div>
              <h3>${completed} tasks completed</h3>
              <p>Keep going. You're doing amazing! 💜</p>
            </div>
          `)}
        </div>
      `;
    },

    // DEADLINES
    deadlines(data) {
      return `
        <div class="page-content">
          <header class="page-header">
            <span class="section-kicker">STAY ONE STEP AHEAD</span>
            <h1>Deadlines <span>✧</span></h1>
            <p>Deadlines are attached to study topics and used by the schedule generator.</p>
          </header>

          ${panel("Upcoming Deadlines", deadlineRows(data.deadlines))}
          <p class="helper-text"><a href="planner.html">Add or change a topic deadline in Study Planner →</a></p>
        </div>
      `;
    },

    // ACHIEVEMENTS
    achievements(data) {
      const tasks = allTasks(data);
      const subjects = data.subjects || [];

      const completed = tasks.filter(
        task => task.status === "completed"
      ).length;

      const achievements = [
        ["🌱", "First Step", "Add your first study task.", tasks.length >= 1],
        ["⭐", "Task Starter", "Complete your first task.", completed >= 1],
        ["🏆", "Consistency", "Complete 5 tasks.", completed >= 5],
        ["💎", "Study Champion", "Complete 10 tasks.", completed >= 10],
        ["📚", "Organised", "Add 3 subjects.", subjects.length >= 3]
      ];

      return `
        <div class="page-content">
          <header class="page-header">
            <span class="section-kicker">LITTLE WINS, BIG DREAMS</span>
            <h1>Achievements <span>✧</span></h1>
            <p>Celebrate every milestone on your learning journey.</p>
          </header>

          <div class="achievement-grid">
            ${achievements.map(item => `
              <div class="achievement-card ${item[3] ? "unlocked" : ""}">
                <div class="achievement-icon">${item[0]}</div>
                <h3>${item[1]}</h3>
                <p>${item[2]}</p>
                <span>${item[3] ? "Unlocked ✓" : "Not unlocked yet"}</span>
              </div>
            `).join("")}
          </div>
        </div>
      `;
    },

    // PROFILE
    profile(data) {
      return `
        <div class="page-content">
          <header class="page-header">
            <span class="section-kicker">A LITTLE SPACE FOR YOU</span>
            <h1>My Profile <span>✿</span></h1>
            <p>Manage your personal study details.</p>
          </header>

          ${panel("Personal Details", `
            <form data-form="profile">
              ${formField("Your Name", "name")}
              ${formField("Email Address", "email", "email")}
              <button class="btn" type="submit">Save Profile</button>
            </form>
          `)}
        </div>
      `;
    },

    // SETTINGS
    settings(data) {
      const settings = data.settings || {
        theme: "light",
        notifications: true
      };
      const avatars = [
        ["😊", "Happy"],
        ["👩🏻‍🎓", "Lavender scholar"],
        ["👩🏽‍🎓", "Golden scholar"],
        ["🧑‍🎓", "Study buddy"],
        ["🌸", "Cherry blossom"],
        ["🦋", "Butterfly"],
        ["🐱", "Little cat"],
        ["🐻", "Teddy bear"],
        ["🐰", "Bunny"],
        ["🌙", "Moon"],
        ["⭐", "Star"],
        ["🧋", "Boba"]
      ];

      return `
        <div class="page-content">
          <header class="page-header">
            <span class="section-kicker">MAKE IT YOUR OWN</span>
            <h1>Settings <span>✧</span></h1>
            <p>Personalise your StudySync experience.</p>
          </header>

          ${panel("Appearance", `
            <form data-form="settings">
              <fieldset class="avatar-picker">
                <legend>Choose your avatar</legend>
                <p class="avatar-picker-hint">Pick a little icon that feels like you.</p>
                <div class="avatar-options">
                  ${avatars.map(([avatar, label]) => `
                    <label class="avatar-option" title="${esc(label)}">
                      <input type="radio" name="avatar" value="${esc(avatar)}"
                        ${data.profile?.avatar === avatar ? "checked" : ""}>
                      <span aria-hidden="true">${avatar}</span>
                      <span class="avatar-option-label">${esc(label)}</span>
                    </label>
                  `).join("")}
                </div>
              </fieldset>

              <label class="form-field">
                <span>Color theme</span>
                <select name="theme">
                  <option value="light" ${settings.theme === "light" ? "selected" : ""}>Plum, Rose &amp; Gold</option>
                  <option value="dark" ${settings.theme === "dark" ? "selected" : ""}>Dark Mode</option>
                </select>
              </label>

              <label class="checkbox-field">
                <input type="checkbox" name="notifications"
                  ${settings.notifications ? "checked" : ""}>
                <span>Enable notifications</span>
              </label>

              <button class="btn" type="submit">Save Settings</button>
            </form>
          `)}

          ${panel("Your Data", `
            <p>Your study records are stored in your account. Appearance preferences stay on this device.</p>
            ${button("Export My Data", "export-data")}
          `)}
        </div>
      `;
    }

  };

  window.StudySyncPages = Pages;

})();