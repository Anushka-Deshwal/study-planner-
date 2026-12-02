document.addEventListener('DOMContentLoaded', () => {

    const days = [
        'Monday',
        'Tuesday',
        'Wednesday',
        'Thursday',
        'Friday',
        'Saturday',
        'Sunday'
    ];

    const form = document.getElementById('plannerForm');

    const board = document.getElementById('plannerWeek');

    function render() {

        const data = getDB();

        board.innerHTML = '';

        days.forEach(day => {

            const column = document.createElement('section');

            column.className = 'day-column';

            column.innerHTML = '<h3>' + day + '</h3>';

            data.tasks
                .filter(task => task.day === day)
                .forEach(task => {

                    const item = document.createElement('div');

                    item.className = 'plan-item';

                    item.innerHTML = `
                        ${esc(task.title)}
                        <small>
                            ${esc(task.time)} · ${esc(task.subject)}
                        </small>
                    `;

                    column.appendChild(item);

                });

            board.appendChild(column);

        });
    }

    form.onsubmit = event => {

        event.preventDefault();

        const data = getDB();

        data.tasks.push({
            id: uid(),
            title: document.getElementById('planTask').value.trim(),
            subject: document.getElementById('planSubject').value.trim(),
            day: document.getElementById('planDay').value,
            time: document.getElementById('planTime').value,
            done: false
        });

        saveDB(data);

        form.reset();

        render();
    };

    render();

});