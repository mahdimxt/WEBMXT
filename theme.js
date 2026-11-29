(function () {
    const theme = localStorage.getItem("mxt_theme") || "dark";
    const color = localStorage.getItem("mxt_color") || "#168cff";
    const fontSize = localStorage.getItem("mxt_font_size") || "medium";

    const sizes = {
        small: "13px",
        medium: "15px",
        large: "18px"
    };

    function applyTheme() {
        const root = document.documentElement;

        root.style.setProperty("--mxt-accent", color);
        root.style.setProperty("--mxt-font-size", sizes[fontSize] || "15px");

        let isLight = theme === "light";

        if (theme === "system") {
            isLight = window.matchMedia(
                "(prefers-color-scheme: light)"
            ).matches;
        }

        root.dataset.mxtTheme = isLight ? "light" : "dark";

        let oldStyle = document.getElementById("mxt-global-theme");

        if (oldStyle) {
            oldStyle.remove();
        }

        const style = document.createElement("style");
        style.id = "mxt-global-theme";

        if (isLight) {
            style.textContent = `
                body {
                    background: #f1f5f9 !important;
                    color: #172033 !important;
                }

                .topbar,
                header {
                    background: #ffffff !important;
                    color: #172033 !important;
                    border-color: #dce4ef !important;
                }

                .topbar a,
                header a {
                    color: #172033 !important;
                }

                .container,
                main {
                    color: #172033;
                }

                .profile-card,
                .setting-item,
                .about-card,
                .preview-box,
                .privacy-item {
                    background: #ffffff !important;
                    color: #172033 !important;
                    border-color: #dce4ef !important;
                }

                .section-title,
                .setting-info small,
                .profile-info p {
                    color: #64748b !important;
                }

                button {
                    --accent: ${color};
                }
            `;
        } else {
            style.textContent = `
                body {
                    background: #080d1b !important;
                    color: #f4f6ff !important;
                }
            `;
        }

        document.head.appendChild(style);

        root.style.setProperty("--accent", color);
    }

    window.applyMXTTheme = applyTheme;

    applyTheme();

    window.matchMedia(
        "(prefers-color-scheme: light)"
    ).addEventListener("change", function () {
        if (localStorage.getItem("mxt_theme") === "system") {
            applyTheme();
        }
    });
})();
