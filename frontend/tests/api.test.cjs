const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function createApi() {
    const calls = [];
    const session = new Map();
    const preferences = new Map();
    const user = {
        user_id: 7,
        name: "Ada",
        email: "ada@example.com",
        created_at: null
    };
    const subject = {
        subject_id: 4,
        user_id: 7,
        subject_name: "Mathematics",
        priority: "high"
    };
    const topic = {
        topic_id: 9,
        subject_id: 4,
        topic_name: "Algebra",
        estimated_minutes: 45,
        difficulty: "medium",
        deadline: null,
        notes: null
    };

    const window = {
        STUDYSYNC_CONFIG: { apiBaseUrl: "http://127.0.0.1:8000" },
        dispatchEvent() {}
    };
    const context = {
        window,
        URL,
        Event: class Event {
            constructor(type) {
                this.type = type;
            }
        },
        localStorage: {
            getItem: key => preferences.get(key) || null,
            setItem: (key, value) => preferences.set(key, value)
        },
        sessionStorage: {
            getItem: key => session.get(key) || null,
            setItem: (key, value) => session.set(key, value),
            removeItem: key => session.delete(key)
        },
        fetch: async (url, options) => {
            const parsedUrl = new URL(url);
            const method = options.method || "GET";
            calls.push({
                path: parsedUrl.pathname,
                method,
                headers: options.headers,
                credentials: options.credentials,
                body: options.body ? JSON.parse(options.body) : null
            });

            let body = {};
            if (parsedUrl.pathname === "/users/login") {
                body = { access_token: "mock-access-token", token_type: "bearer" };
            } else if (parsedUrl.pathname === "/users/me") {
                body = user;
            } else if (parsedUrl.pathname === "/subjects/" && method === "GET") {
                body = [subject];
            } else if (parsedUrl.pathname === "/subjects/4/topics" && method === "GET") {
                body = [topic];
            } else if (parsedUrl.pathname === "/tasks/") {
                body = [{
                    task_id: 15,
                    topic_id: 9,
                    schedule_id: 3,
                    scheduled_date: "2026-12-07",
                    start_time: "09:00:00",
                    end_time: "09:45:00",
                    status: "pending",
                    completed_at: null,
                    topic
                }];
            } else if (parsedUrl.pathname === "/quick-tasks/") {
                body = [];
            } else if (parsedUrl.pathname === "/planner/schedules") {
                body = [];
            } else if (parsedUrl.pathname === "/planner/availability") {
                body = [];
            } else if (parsedUrl.pathname === "/planner/generate") {
                body = {
                    schedule: { schedule_id: 3 },
                    tasks: [],
                    unplanned_topic_ids: []
                };
            }

            return {
                ok: true,
                status: 200,
                text: async () => JSON.stringify(body)
            };
        }
    };

    vm.runInNewContext(
        fs.readFileSync(path.join(__dirname, "..", "js", "api.js"), "utf8"),
        context,
        { filename: "api.js" }
    );
    return { API: window.StudySyncAPI, calls, session, preferences };
}

test("API URL is same-origin when deployed and targets localhost in static dev", () => {
    const source = fs.readFileSync(
        path.join(__dirname, "..", "js", "config.js"),
        "utf8"
    );
    const deployedWindow = {
        location: {
            hostname: "studysync.example.railway.app",
            port: "",
            origin: "https://studysync.example.railway.app"
        }
    };
    vm.runInNewContext(source, { window: deployedWindow });
    assert.equal(
        deployedWindow.STUDYSYNC_CONFIG.apiBaseUrl,
        "https://studysync.example.railway.app"
    );

    const localWindow = {
        location: {
            hostname: "127.0.0.1",
            port: "5500",
            origin: "http://127.0.0.1:5500"
        }
    };
    vm.runInNewContext(source, { window: localWindow });
    assert.equal(localWindow.STUDYSYNC_CONFIG.apiBaseUrl, "http://127.0.0.1:8000");
});

test("frontend authenticates, maps API data, and uses backend routes", async () => {
    const { API, calls, session, preferences } = createApi();

    assert.equal(await API.initialize(), false);
    await API.login("ada@example.com", "temporary-password");

    const data = API.get();
    assert.equal(data.profile.name, "Ada");
    assert.equal(data.subjects[0].id, "4");
    assert.equal(data.topics[0].name, "Algebra");
    assert.equal(data.tasks[0].id, "15");
    assert.equal(data.tasks[0].time, "09:00 - 09:45");

    await API.createTopic({
        title: "Geometry",
        subjectId: "4",
        estimatedMinutes: "30",
        difficulty: "easy"
    });
    await API.generatePlan("2026-12-07", true);

    const topicRequest = calls.find(
        call => call.path === "/subjects/4/topics" && call.method === "POST"
    );
    assert.deepEqual(topicRequest.body, {
        topic_name: "Geometry",
        estimated_minutes: 30,
        difficulty: "easy",
        deadline: null
    });
    assert.equal(topicRequest.credentials, "omit");
    assert.equal(topicRequest.headers.Authorization, "Bearer mock-access-token");

    const planRequest = calls.find(call => call.path === "/planner/generate");
    assert.deepEqual(planRequest.body, {
        week_start: "2026-12-07",
        replace_existing: true
    });
    assert.equal(session.get("studysync_access_token"), "mock-access-token");
    assert.equal([...preferences.values()].some(value => value.includes("temporary-password")), false);
});

test("quick task creation and checkbox actions use the quick-task API", async () => {
    const { API, calls } = createApi();
    await API.login("ada@example.com", "temporary-password");
    await API.createQuickTask({
        title: "Review notes",
        dueDate: "2026-12-10"
    });
    await API.updateTaskStatus("quick-18", "completed");
    await API.updateTaskStatus("quick-18", "pending");
    await API.deleteTask("quick-18");

    const creation = calls.find(
        call => call.path === "/quick-tasks/" && call.method === "POST"
    );
    assert.deepEqual(creation.body, {
        title: "Review notes",
        due_date: "2026-12-10"
    });
    assert.ok(calls.some(
        call => call.path === "/quick-tasks/18" &&
            call.method === "PATCH" &&
            call.body.status === "completed"
    ));
    assert.ok(calls.some(
        call => call.path === "/quick-tasks/18" &&
            call.method === "PATCH" &&
            call.body.status === "pending"
    ));
    assert.ok(calls.some(
        call => call.path === "/quick-tasks/18" && call.method === "DELETE"
    ));
});
