document.addEventListener('DOMContentLoaded', () => {

    const data = getDB();

    const completed = data.tasks.filter(task => task.done);

    document.getElementById('allCompleted').textContent =
        completed.length;

    document.getElementById('allSubjects').textContent =
        data.subjects.length;

    document.getElementById('allStars').textContent =
        data.stars || 0;

    document.getElementById('progressTasks').innerHTML =
        completed.map(task =>
            '<p>✓ ' + esc(task.title) + '</p>'
        ).join('') ||
        '<p class="muted">Completed tasks will appear here.</p>';

});