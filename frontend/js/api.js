(function () {
    "use strict";

    const config = window.STUDYSYNC_CONFIG || {};
    const apiBase = new URL(config.apiBaseUrl || "http://127.0.0.1:8000");
    const tokenKey = "studysync_access_token";
    const preferencesKey = "studysync_preferences_v1";

    if (
        apiBase.protocol !== "https:" &&
        !["localhost", "127.0.0.1", "[::1]"].includes(apiBase.hostname)
    ) {
        throw new Error("StudySync requires HTTPS outside localhost.");
    }

    const defaults = {
        subjects: [],
        topics: [],
        tasks: [],
        quickTasks: [],
        deadlines: [],
        availability: [],
        schedules: [],
        profile: { name: "Student", email: "", avatar: "😊" },
        settings: { theme: "light", notifications: true }
    };

    function clone(value) {
        return JSON.parse(JSON.stringify(value));
    }

    function readPreferences() {
        try {
            const raw = localStorage.getItem(preferencesKey);
            const saved = raw ? JSON.parse(raw) : {};
            return {
                ...defaults.settings,
                ...saved.settings,
                avatar: saved.avatar || defaults.profile.avatar
            };
        } catch (error) {
            console.error("Could not read StudySync preferences:", error);
            return { ...defaults.settings, avatar: defaults.profile.avatar };
        }
    }

    function savePreferences(settings, avatar) {
        localStorage.setItem(preferencesKey, JSON.stringify({ settings, avatar }));
    }

    function readToken() {
        return sessionStorage.getItem(tokenKey);
    }

    function clearToken() {
        sessionStorage.removeItem(tokenKey);
    }

    function formatApiError(payload, status) {
        if (typeof payload?.detail === "string") {
            return payload.detail;
        }
        if (Array.isArray(payload?.detail)) {
            return payload.detail.map(item => item.msg || "Invalid input").join(" ");
        }
        return `StudySync request failed (${status}).`;
    }

    async function request(path, options = {}) {
        const headers = { Accept: "application/json", ...options.headers };
        const token = readToken();
        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }
        if (options.body !== undefined) {
            headers["Content-Type"] = "application/json";
        }

        let response;
        try {
            response = await fetch(new URL(path, apiBase), {
                ...options,
                headers,
                credentials: "omit"
            });
        } catch (error) {
            throw new Error(
                "Could not reach the StudySync API. Check that the backend is running and its URL is configured."
            );
        }

        if (response.status === 204) {
            return null;
        }

        const text = await response.text();
        let payload = null;
        if (text) {
            try {
                payload = JSON.parse(text);
            } catch (error) {
                throw new Error("The StudySync API returned an invalid response.");
            }
        }

        if (!response.ok) {
            if (response.status === 401 && token) {
                clearToken();
                window.dispatchEvent(new Event("studysync:unauthorized"));
            }
            throw new Error(formatApiError(payload, response.status));
        }
        return payload;
    }

    function mapTask(task) {
        const scheduledDate = task.scheduled_date;
        const day = new Date(`${scheduledDate}T00:00:00`).toLocaleDateString(
            "en-US",
            { weekday: "long" }
        );
        return {
            id: String(task.task_id),
            topicId: String(task.topic_id),
            title: task.topic.topic_name,
            subjectId: String(task.topic.subject_id),
            dueDate: scheduledDate,
            day,
            startTime: task.start_time.slice(0, 5),
            endTime: task.end_time.slice(0, 5),
            time: `${task.start_time.slice(0, 5)} - ${task.end_time.slice(0, 5)}`,
            status: task.status,
            completedAt: task.completed_at
        };
    }

    let data = clone(defaults);
    let profile = { ...defaults.profile };

    async function reload() {
        const user = await request("/users/me");
        const subjects = await request("/subjects/");
        const topicGroups = await Promise.all(
            subjects.map(subject =>
                request(`/subjects/${subject.subject_id}/topics`)
            )
        );
        const [tasks, quickTasks, schedules, availability] = await Promise.all([
            request("/tasks/"),
            request("/quick-tasks/"),
            request("/planner/schedules"),
            request("/planner/availability")
        ]);
        const preferences = readPreferences();

        const normalizedSubjects = subjects.map(subject => ({
            id: String(subject.subject_id),
            name: subject.subject_name,
            priority: subject.priority,
            description: ""
        }));
        const topics = topicGroups.flat().map(topic => ({
            id: String(topic.topic_id),
            subjectId: String(topic.subject_id),
            name: topic.topic_name,
            estimatedMinutes: topic.estimated_minutes,
            difficulty: topic.difficulty,
            deadline: topic.deadline,
            notes: topic.notes || ""
        }));

        profile = {
            name: user.name,
            email: user.email,
            avatar: preferences.avatar
        };
        data = {
            subjects: normalizedSubjects,
            topics,
            tasks: tasks.map(mapTask),
            quickTasks: quickTasks.map(task => ({
                id: `quick-${task.quick_task_id}`,
                title: task.title,
                subjectId: "",
                dueDate: task.due_date,
                time: "",
                status: task.status,
                completedAt: task.completed_at
            })),
            deadlines: topics
                .filter(topic => topic.deadline)
                .map(topic => ({
                    id: topic.id,
                    topicId: topic.id,
                    subjectId: topic.subjectId,
                    title: topic.name,
                    date: topic.deadline
                })),
            availability,
            schedules: schedules.map(schedule => ({
                id: String(schedule.schedule_id),
                weekStart: schedule.week_start,
                status: schedule.status
            })),
            profile,
            settings: preferences
        };
        window.dispatchEvent(new Event("studysync:update"));
        return get();
    }

    const API = {
        async register(name, email, password) {
            return request("/users/register", {
                method: "POST",
                body: JSON.stringify({ name, email, password })
            });
        },

        async login(email, password) {
            const result = await request("/users/login", {
                method: "POST",
                body: JSON.stringify({ email, password })
            });
            sessionStorage.setItem(tokenKey, result.access_token);
            await reload();
            return get();
        },

        async initialize() {
            if (!readToken()) {
                return false;
            }
            await reload();
            return true;
        },

        async refresh() {
            return reload();
        },

        logout() {
            clearToken();
            data = clone(defaults);
            profile = { ...defaults.profile };
        },

        get() {
            return clone(data);
        },

        getProfile() {
            return clone(profile);
        },

        async updateProfile(changes) {
            await request("/users/me", {
                method: "PATCH",
                body: JSON.stringify({
                    name: changes.name,
                    email: changes.email
                })
            });
            return reload();
        },

        getSettings() {
            return clone(data.settings);
        },

        updateSettings(changes) {
            const settings = { ...data.settings, ...changes };
            const avatar = changes.avatar || profile.avatar || defaults.profile.avatar;
            savePreferences(settings, avatar);
            data.settings = settings;
            profile.avatar = avatar;
            data.profile = clone(profile);
            window.dispatchEvent(new Event("studysync:update"));
            return clone(settings);
        },

        getSubjects() {
            return clone(data.subjects);
        },

        async createSubject(subject) {
            await request("/subjects/", {
                method: "POST",
                body: JSON.stringify({
                    subject_name: subject.name,
                    priority: subject.priority || "medium"
                })
            });
            return reload();
        },

        async deleteSubject(id) {
            await request(`/subjects/${encodeURIComponent(id)}`, {
                method: "DELETE"
            });
            return reload();
        },

        getTopics(subjectId) {
            return clone(data.topics.filter(topic =>
                !subjectId || topic.subjectId === String(subjectId)
            ));
        },

        async createTopic(topic) {
            await request(`/subjects/${encodeURIComponent(topic.subjectId)}/topics`, {
                method: "POST",
                body: JSON.stringify({
                    topic_name: topic.title,
                    estimated_minutes: Number(topic.estimatedMinutes),
                    difficulty: topic.difficulty || "medium",
                    deadline: topic.dueDate || null
                })
            });
            return reload();
        },

        async deleteTopic(topicId) {
            const topic = data.topics.find(item => item.id === String(topicId));
            if (!topic) {
                throw new Error("Study topic not found.");
            }
            await request(
                `/subjects/${encodeURIComponent(topic.subjectId)}/topics/${encodeURIComponent(topic.id)}`,
                { method: "DELETE" }
            );
            return reload();
        },

        getTasks() {
            return clone([...data.tasks, ...data.quickTasks]);
        },

        async createQuickTask(task) {
            await request("/quick-tasks/", {
                method: "POST",
                body: JSON.stringify({
                    title: task.title,
                    due_date: task.dueDate || null
                })
            });
            return reload();
        },

        async updateTaskStatus(id, status) {
            const quickTaskId = String(id).startsWith("quick-") ?
                String(id).slice("quick-".length) :
                null;
            const endpoint = quickTaskId === null ?
                `/tasks/${encodeURIComponent(id)}` :
                `/quick-tasks/${encodeURIComponent(quickTaskId)}`;
            await request(endpoint, {
                method: "PATCH",
                body: JSON.stringify({ status })
            });
            return reload();
        },

        async deleteTask(id) {
            const quickTaskId = String(id).startsWith("quick-") ?
                String(id).slice("quick-".length) :
                null;
            const endpoint = quickTaskId === null ?
                `/tasks/${encodeURIComponent(id)}` :
                `/quick-tasks/${encodeURIComponent(quickTaskId)}`;
            await request(endpoint, {
                method: "DELETE"
            });
            return reload();
        },

        getDeadlines() {
            return clone(data.deadlines);
        },

        getAvailability() {
            return clone(data.availability);
        },

        async saveAvailability(availability) {
            await request("/planner/availability", {
                method: "PUT",
                body: JSON.stringify(availability)
            });
            return reload();
        },

        async generatePlan(weekStart, replaceExisting) {
            const result = await request("/planner/generate", {
                method: "POST",
                body: JSON.stringify({
                    week_start: weekStart,
                    replace_existing: Boolean(replaceExisting)
                })
            });
            await reload();
            return result;
        },

        getPlan() {
            return clone(data.schedules);
        },

        getProgress() {
            const tasks = [...data.tasks, ...data.quickTasks];
            const completed = tasks.filter(
                task => task.status === "completed"
            ).length;
            return {
                total: tasks.length,
                completed,
                pending: tasks.length - completed,
                percentage: tasks.length
                    ? Math.round((completed / tasks.length) * 100)
                    : 0
            };
        },

        exportData() {
            return JSON.stringify(get(), null, 2);
        }
    };

    function get() {
        return API.get();
    }

    window.StudySyncAPI = API;
})();
