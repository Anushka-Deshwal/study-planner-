const diary = document.getElementById("diary");
const openButton = document.getElementById("openDiary");
const dashboardButton = document.getElementById("enterDashboard");
const hint = document.getElementById("openHint");

let diaryOpened = false;

openButton.addEventListener("click", function() {

    if (diaryOpened) return;

    diaryOpened = true;

    diary.classList.add("open");

    openButton.disabled = true;

    hint.textContent = "A new chapter begins...";

    setTimeout(function() {
        hint.textContent = "Your journey starts here ♡";
    }, 1500);

});

dashboardButton.addEventListener("click", function() {
    window.location.href = "dashboard.html";
});