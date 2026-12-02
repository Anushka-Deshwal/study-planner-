document.addEventListener('DOMContentLoaded', () => {

    const data = getDB();

    const profile = data.profile;

    const nameInput = document.getElementById('profileName');
    const branchInput = document.getElementById('profileBranch');
    const semesterInput = document.getElementById('profileSemester');
    const affirmationInput = document.getElementById('profileAffirmation');

    nameInput.value = profile.name || '';
    branchInput.value = profile.branch || '';
    semesterInput.value = profile.semester || '';
    affirmationInput.value = profile.affirmation || '';

    function update() {

        const name = nameInput.value.trim() || 'Dreamer';

        document.getElementById('profileHeading').textContent =
            'Hello, ' + name + '!';

        document.getElementById('avatarPreview').textContent =
            name[0].toUpperCase();
    }

    nameInput.oninput = update;

    update();

    document.getElementById('profileForm').onsubmit = event => {

        event.preventDefault();

        const updatedData = getDB();

        updatedData.profile = {
            name: nameInput.value,
            branch: branchInput.value,
            semester: semesterInput.value,
            affirmation: affirmationInput.value
        };

        saveDB(updatedData);

        update();

        alert('Profile saved ♡');
    };

});