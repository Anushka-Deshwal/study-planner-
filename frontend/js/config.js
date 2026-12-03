(function () {
    "use strict";

    const isLocalStaticDevServer =
        ["localhost", "127.0.0.1"].includes(window.location.hostname) &&
        window.location.port === "5500";

    window.STUDYSYNC_CONFIG = Object.freeze({
        apiBaseUrl: isLocalStaticDevServer ?
            "http://127.0.0.1:8000" :
            window.location.origin
    });
})();
