(function () {
    "use strict";

    const API = window.StudySyncAPI;
    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");
    const message = document.getElementById("authMessage");
    const title = document.getElementById("authTitle");
    const toggleText = document.getElementById("authToggleText");
    const toggle = document.getElementById("authToggle");

    function showMessage(text, isError) {
        message.textContent = text;
        message.classList.toggle("error", Boolean(isError));
    }

    function setMode(registering) {
        loginForm.hidden = registering;
        registerForm.hidden = !registering;
        title.textContent = registering ? "Create your account" : "Welcome back";
        toggleText.textContent = registering ?
            "Already have an account?" :
            "New to StudySync?";
        toggle.textContent = registering ? "Sign in" : "Create an account";
        showMessage("", false);
    }

    async function enterApp(email, password) {
        await API.login(email, password);
        location.href = "dashboard.html";
    }

    loginForm.addEventListener("submit", async event => {
        event.preventDefault();
        const submit = loginForm.querySelector('button[type="submit"]');
        submit.disabled = true;
        showMessage("Signing in…", false);
        try {
            const values = new FormData(loginForm);
            await enterApp(values.get("email"), values.get("password"));
        } catch (error) {
            showMessage(error.message || "Sign-in failed.", true);
        } finally {
            submit.disabled = false;
        }
    });

    registerForm.addEventListener("submit", async event => {
        event.preventDefault();
        const submit = registerForm.querySelector('button[type="submit"]');
        submit.disabled = true;
        showMessage("Creating your account…", false);
        try {
            const values = new FormData(registerForm);
            await API.register(
                values.get("name"),
                values.get("email"),
                values.get("password")
            );
            await enterApp(values.get("email"), values.get("password"));
        } catch (error) {
            showMessage(error.message || "Account creation failed.", true);
        } finally {
            submit.disabled = false;
        }
    });

    toggle.addEventListener("click", () => {
        setMode(registerForm.hidden);
    });
})();
