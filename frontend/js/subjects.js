document.addEventListener('DOMContentLoaded', () => {

    const form = document.getElementById('subjectForm');

    const grid = document.getElementById('subjectsGrid');

    function render() {

        const data = getDB();

        grid.innerHTML = data.subjects.length ?
            '' :
            '<p class="muted">No subjects yet. Add your first subject above.</p>';

        data.subjects.forEach(subject => {

            const card = document.createElement('article');

            card.className = 'subject-card';

            card.innerHTML = `
                <button class="delete-item">×</button>
                <h3>${esc(subject.name)}</h3>
                <p>${esc(subject.branch)} · ${esc(subject.semester)}</p>
            `;

            card.querySelector('button').onclick = () => {

                const updatedData = getDB();

                updatedData.subjects = updatedData.subjects.filter(
                    item => item.id !== subject.id
                );

                saveDB(updatedData);

                render();
            };

            grid.appendChild(card);

        });
    }

    form.onsubmit = event => {

        event.preventDefault();

        const data = getDB();

        data.subjects.push({
            id: uid(),
            name: document.getElementById('subjectName').value.trim(),
            branch: document.getElementById('subjectBranch').value.trim(),
            semester: document.getElementById('subjectSemester').value.trim()
        });

        saveDB(data);

        form.reset();

        render();
    };

    render();

});