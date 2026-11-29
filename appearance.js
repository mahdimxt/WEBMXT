const themeButtons = document.querySelectorAll("[data-theme]");
const colorButtons = document.querySelectorAll("[data-color]");
const sizeButtons = document.querySelectorAll("[data-size]");

const saveButton = document.getElementById("saveAppearance");

let settings = {
    theme: localStorage.getItem("mxt_theme") || "dark",
    color: localStorage.getItem("mxt_color") || "#168cff",
    size: localStorage.getItem("mxt_font_size") || "medium"
};

function applySettings() {
    document.documentElement.style.setProperty(
        "--accent",
        settings.color
    );

    themeButtons.forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.theme === settings.theme
        );
    });

    colorButtons.forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.color === settings.color
        );
    });

    sizeButtons.forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.size === settings.size
        );
    });

    const sizes = {
        small: "13px",
        medium: "15px",
        large: "18px"
    };

    document.querySelector(".preview-message").style.fontSize =
        sizes[settings.size];
}

themeButtons.forEach(button => {
    button.addEventListener("click", () => {
        settings.theme = button.dataset.theme;
        applySettings();
    });
});

colorButtons.forEach(button => {
    button.addEventListener("click", () => {
        settings.color = button.dataset.color;
        applySettings();
    });
});

sizeButtons.forEach(button => {
    button.addEventListener("click", () => {
        settings.size = button.dataset.size;
        applySettings();
    });
});

saveButton.addEventListener("click", () => {
    localStorage.setItem("mxt_theme", settings.theme);
    localStorage.setItem("mxt_color", settings.color);
    localStorage.setItem("mxt_font_size", settings.size);

    alert("تنظیمات ظاهری ذخیره شد.");
});

applySettings();
