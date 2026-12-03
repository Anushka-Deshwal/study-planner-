const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

test("scheduled tasks render as completion checkboxes in either status", () => {
    const window = {};
    const source = fs.readFileSync(
        path.join(__dirname, "..", "js", "pages.js"),
        "utf8"
    );
    vm.runInNewContext(source, { window }, { filename: "pages.js" });

    const data = {
        availability: [],
        deadlines: [],
        schedules: [],
        profile: { name: "Ada" },
        subjects: [{ id: "4", name: "Mathematics" }],
        tasks: [
            {
                id: "15",
                title: "Algebra",
                subjectId: "4",
                status: "pending",
                dueDate: "2026-12-07"
            },
            {
                id: "16",
                title: "Geometry",
                subjectId: "4",
                status: "completed",
                dueDate: "2026-12-07"
            }
        ],
        quickTasks: [{
            id: "quick-17",
            title: "Read biology",
            subjectId: "",
            dueDate: null,
            status: "pending"
        }],
        topics: []
    };
    const dashboardHtml = window.StudySyncPages.dashboard(data);
    const plannerPageHtml = window.StudySyncPages.planner(data);
    const weeklyPlanHtml = window.StudySyncPages["ai-planner"](data);
    const dashboardCheckboxes = [...dashboardHtml.matchAll(
        /<input class="task-status-checkbox"[^>]*>/g
    )].map(match => match[0]);
    const plannerCheckboxes = [...plannerPageHtml.matchAll(
        /<input class="task-status-checkbox"[^>]*>/g
    )].map(match => match[0]);
    const scheduledCheckboxes = [...weeklyPlanHtml.matchAll(
        /<input class="task-status-checkbox"[^>]*>/g
    )].map(match => match[0]);

    assert.equal(dashboardCheckboxes.length, 3);
    assert.equal(plannerCheckboxes.length, 1);
    assert.match(plannerPageHtml, /data-form="quick-task"/);
    assert.match(plannerCheckboxes[0], /data-id="quick-17"/);
    assert.match(plannerCheckboxes[0], /aria-label="Mark as completed: Read biology"/);
    assert.equal(scheduledCheckboxes.length, 2);
    assert.match(scheduledCheckboxes[0], /data-id="15"/);
    assert.match(scheduledCheckboxes[0], /aria-label="Mark as completed: Algebra"/);
    assert.doesNotMatch(scheduledCheckboxes[0], /\bchecked\b/);
    assert.match(scheduledCheckboxes[1], /data-id="16"/);
    assert.match(scheduledCheckboxes[1], /aria-label="Mark as pending: Geometry"/);
    assert.match(scheduledCheckboxes[1], /\bchecked\b/);
});

test("empty task lists explain how scheduled tasks are created", () => {
    const window = {};
    const source = fs.readFileSync(
        path.join(__dirname, "..", "js", "pages.js"),
        "utf8"
    );
    vm.runInNewContext(source, { window }, { filename: "pages.js" });

    const html = window.StudySyncPages["ai-planner"]({
        availability: [],
        deadlines: [],
        schedules: [],
        subjects: [],
        tasks: [],
        topics: []
    });

    assert.match(html, /No sessions scheduled yet/);
    assert.match(html, /generate a plan above/);
    assert.doesNotMatch(html, /Add your first study task/);
});
