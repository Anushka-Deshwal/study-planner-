document.addEventListener('DOMContentLoaded', () => {

    document.getElementById('aiForm').onsubmit = event => {

        event.preventDefault();

        const prompt = document.getElementById('aiPrompt').value.trim();

        const result = document.getElementById('aiResult');

        if (!prompt) {
            return;
        }

        const parts = prompt
            .split(/[.!?\n]+/)
            .map(item => item.trim())
            .filter(Boolean);

        result.innerHTML = `
            <b>Your starter plan</b>

            <ul>
                ${parts.slice(0, 6).map(item =>
                    '<li>' + esc(item) + '</li>'
                ).join('')}
            </ul>

            <p class="muted">
                This is a local demo, not a connected AI model.
            </p>
        `;
    };

});