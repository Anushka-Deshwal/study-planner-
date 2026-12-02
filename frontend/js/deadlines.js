document.addEventListener('DOMContentLoaded', () => {

    const form = document.getElementById('deadlineForm');

    const list = document.getElementById('deadlineList');

    function render() {

        const data = getDB();

        list.innerHTML = data.deadlines.map(deadline => `
            <p class="task-row">
                <b>${esc(deadline.date)}</b>
                ${esc(deadline.title)}
                · ${esc(deadline.subject)}
                <button data-id="${deadline.id}">×</button>
            </p>
        `).join('') || '<p class="muted">No deadlines yet.</p>';

        list.querySelectorAll('button').forEach(button => {

            button.onclick = () => {

                const updatedData = getDB();

                updatedData.deadlines = updatedData.deadlines.filter(
                    item => item.id !== button.dataset.id
                );

                saveDB(updatedData);

                render();
            };

        });
    }

    form.onsubmit = event => {

        event.preventDefault();

        const data = getDB();

        data.deadlines.push({
            id: uid(),
            title: document.getElementById('deadlineTitle').value,
            subject: document.getElementById('deadlineSubject').value,
            date: document.getElementById('deadlineDate').value,
            type: document.getElementById('deadlineType').value
        });

        saveDB(data);

        form.reset();

        render();
    };

    render();

});