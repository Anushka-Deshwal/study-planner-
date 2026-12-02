(function() {
    "use strict";

    const STORAGE_KEY = "studysync_data_v1";

    const defaultData = {
        subjects: [],
        topics: [],
        tasks: [],
        deadlines: [],
        availability: {},
        schedules: [],
        profile: {
            name: "Student",
            email: "",
            avatar: "😊"
        },
        settings: {
            theme: "light",
            notifications: true
        }
    };

    function clone(value) {
        return JSON.parse(JSON.stringify(value));
    }

    function loadData() {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);

            if (!saved) {
                return clone(defaultData);
            }

            const parsed = JSON.parse(saved);

            return {
                ...clone(defaultData),
                ...parsed,
                subjects: parsed.subjects || [],
                topics: parsed.topics || [],
                tasks: parsed.tasks || [],
                deadlines: parsed.deadlines || [],
                availability: parsed.availability || {},
                schedules: parsed.schedules || [],
                profile: {
                    ...defaultData.profile,
                    ...(parsed.profile || {})
                },
                settings: {
                    ...defaultData.settings,
                    ...(parsed.settings || {})
                }
            };
        } catch (error) {
            console.error("StudySync data loading error:", error);
            return clone(defaultData);
        }
    }

    let data = loadData();

    function save() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        window.dispatchEvent(new Event("studysync:update"));
        return true;
    }

    function createId() {
        return (
            Date.now().toString(36) +
            Math.random().toString(36).slice(2, 8)
        );
    }

    function addItem(collection, item) {
        const newItem = {
            id: createId(),
            createdAt: new Date().toISOString(),
            ...item
        };

        data[collection].push(newItem);
        save();

        return newItem;
    }

    function updateItem(collection, id, changes) {
        const index = data[collection].findIndex(
            item => item.id === id
        );

        if (index === -1) return null;

        data[collection][index] = {
            ...data[collection][index],
            ...changes,
            id
        };

        save();
        return data[collection][index];
    }

    function deleteItem(collection, id) {
        const oldLength = data[collection].length;

        data[collection] = data[collection].filter(
            item => item.id !== id
        );

        if (data[collection].length !== oldLength) {
            save();
            return true;
        }

        return false;
    }

    const API = {
        get() {
            return clone(data);
        },

        reset() {
            data = clone(defaultData);
            save();
            return this.get();
        },

        health() {
            return {
                success: true,
                storage: "localStorage"
            };
        },

        // SUBJECTS
        getSubjects() {
            return clone(data.subjects);
        },

        createSubject(subject) {
            return addItem("subjects", subject);
        },

        updateSubject(id, changes) {
            return updateItem("subjects", id, changes);
        },

        deleteSubject(id) {
            data.topics = data.topics.filter(
                topic => topic.subjectId !== id
            );

            data.tasks = data.tasks.filter(
                task => task.subjectId !== id
            );

            save();
            return deleteItem("subjects", id);
        },

        // TOPICS
        getTopics(subjectId) {
            const topics = subjectId ?
                data.topics.filter(
                    topic => topic.subjectId === subjectId
                ) :
                data.topics;

            return clone(topics);
        },

        createTopic(topic) {
            return addItem("topics", topic);
        },

        updateTopic(id, changes) {
            return updateItem("topics", id, changes);
        },

        deleteTopic(id) {
            return deleteItem("topics", id);
        },

        // TASKS
        getTasks() {
            return clone(data.tasks);
        },

        createTask(task) {
            return addItem("tasks", {
                status: "pending",
                ...task
            });
        },

        updateTaskStatus(id, status) {
            return updateItem("tasks", id, { status });
        },

        updateTask(id, changes) {
            return updateItem("tasks", id, changes);
        },

        deleteTask(id) {
            return deleteItem("tasks", id);
        },

        // DEADLINES
        getDeadlines() {
            return clone(data.deadlines);
        },

        createDeadline(deadline) {
            return addItem("deadlines", deadline);
        },

        updateDeadline(id, changes) {
            return updateItem("deadlines", id, changes);
        },

        deleteDeadline(id) {
            return deleteItem("deadlines", id);
        },

        // AVAILABILITY
        saveAvailability(availability) {
            data.availability = {
                ...data.availability,
                ...availability
            };

            save();
            return clone(data.availability);
        },

        getAvailability() {
            return clone(data.availability);
        },

        // PLANNER
        generatePlan() {
            const pendingTasks = data.tasks.filter(
                task => task.status !== "completed"
            );

            const plan = {
                id: createId(),
                createdAt: new Date().toISOString(),
                tasks: pendingTasks.map(task => ({
                    taskId: task.id,
                    title: task.title,
                    subjectId: task.subjectId || null,
                    status: "scheduled"
                }))
            };

            data.schedules.push(plan);
            save();

            return clone(plan);
        },

        getPlan() {
            return clone(data.schedules);
        },

        rescheduleTask(taskId, newDate) {
            return updateItem("tasks", taskId, {
                dueDate: newDate
            });
        },

        // PROGRESS
        getProgress() {
            const total = data.tasks.length;

            const completed = data.tasks.filter(
                task => task.status === "completed"
            ).length;

            const percentage = total ?
                Math.round((completed / total) * 100) :
                0;

            return {
                total,
                completed,
                pending: total - completed,
                percentage
            };
        },

        // PROFILE
        updateProfile(profile) {
            data.profile = {
                ...data.profile,
                ...profile
            };

            save();
            return clone(data.profile);
        },

        getProfile() {
            return clone(data.profile);
        },

        // SETTINGS
        updateSettings(settings) {
            data.settings = {
                ...data.settings,
                ...settings
            };

            save();
            return clone(data.settings);
        },

        getSettings() {
            return clone(data.settings);
        },

        // EXPORT / IMPORT
        exportData() {
            return JSON.stringify(data, null, 2);
        },

        importData(json) {
            try {
                const imported = JSON.parse(json);

                data = {
                    ...clone(defaultData),
                    ...imported
                };

                save();
                return true;
            } catch (error) {
                console.error("Invalid StudySync backup:", error);
                return false;
            }
        }
    };

    window.StudySyncAPI = API;

})();