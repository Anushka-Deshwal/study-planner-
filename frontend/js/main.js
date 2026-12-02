const journal = document.getElementById("journal");
const openButton = document.getElementById("openJournal");
const openHint = document.getElementById("openHint");

let isOpening = false;

function openDiary() {
    if (isOpening) return;

    isOpening = true;
    journal.classList.add("open");
    openHint.textContent = "A new chapter begins...";

    setTimeout(() => {
        openHint.textContent = "Let's make this semester count ♡";
    }, 1600);

    setTimeout(() => {
        window.location.href = "dashboard.html";
    }, 6500);
}

openButton.addEventListener("click", openDiary);

openButton.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openDiary();
    }
});