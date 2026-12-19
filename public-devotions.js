
/* =========================================
   BATINGAW - PUBLIC DEVOTIONS
   Supabase + English / Tagalog Switch
========================================= */

(function () {
    "use strict";

    let devotions = [];
    let currentLanguage = "en";

    const containerId = "devotionsContainer";

    // Wait for Supabase configuration
    async function waitForSupabase() {
        let attempts = 0;

        while (
            !window.stAugSupabaseReady &&
            attempts < 50
        ) {
            await new Promise(resolve =>
                setTimeout(resolve, 200)
            );
            attempts++;
        }

        if (!window.stAugSupabaseReady) {
            throw new Error("Supabase is not ready.");
        }

        return window.stAugSupabaseReady;
    }

    // Load published devotions from Supabase
    async function loadDevotions() {
        const container = document.getElementById(containerId);

        if (!container) {
            console.error(
                "Missing element: #" + containerId
            );
            return;
        }

        container.innerHTML =
            "<p>Loading prayers and devotions...</p>";

        try {
            const supabase = await waitForSupabase();

            const { data, error } = await supabase
                .from("parish_devotions")
                .select("*")
                .eq("is_published", true)
                .order("sort_order", { ascending: true });

            if (error) throw error;

            devotions = data || [];

            displayDevotions();

        } catch (error) {
            console.error("Devotions error:", error);

            container.innerHTML = `
                <p class="devotions-error">
                    Unable to load prayers and devotions.
                    Please try again later.
                </p>
            `;
        }
    }

    // Display devotions in selected language
    function displayDevotions() {
        const container = document.getElementById(containerId);

        if (!container) return;

        if (devotions.length === 0) {
            container.innerHTML =
                "<p>No prayers or devotions available yet.</p>";
            return;
        }

        container.innerHTML = "";

        devotions.forEach(devotion => {
            const title =
                currentLanguage === "en"
                    ? devotion.title_en
                    : devotion.title_tl;

            const body =
                currentLanguage === "en"
                    ? devotion.body_en
                    : devotion.body_tl;

            const card = document.createElement("article");
            card.className = "devotion-card";

            const heading = document.createElement("h3");
            heading.textContent =
                title || "Untitled Devotion";

            const category = document.createElement("small");
            category.className = "devotion-category";
            category.textContent =
                devotion.category || "Prayer";

            const paragraph = document.createElement("p");
            paragraph.className = "devotion-body";
            paragraph.style.whiteSpace = "pre-line";
            paragraph.textContent =
                body || "No prayer content available.";

            card.appendChild(category);
            card.appendChild(heading);
            card.appendChild(paragraph);

            container.appendChild(card);
        });
    }

    // Switch language
    function setDevotionLanguage(language) {
        if (language !== "en" && language !== "tl") {
            return;
        }

        currentLanguage = language;

        const englishButton =
            document.getElementById("devotionEnglish");

        const tagalogButton =
            document.getElementById("devotionTagalog");

        if (englishButton) {
            englishButton.classList.toggle(
                "active",
                language === "en"
            );
        }

        if (tagalogButton) {
            tagalogButton.classList.toggle(
                "active",
                language === "tl"
            );
        }

        displayDevotions();
    }

    // Initialize public devotions
    function initializeDevotions() {
        const englishButton =
            document.getElementById("devotionEnglish");

        const tagalogButton =
            document.getElementById("devotionTagalog");

        if (englishButton) {
            englishButton.addEventListener("click", () => {
                setDevotionLanguage("en");
            });
        }

        if (tagalogButton) {
            tagalogButton.addEventListener("click", () => {
                setDevotionLanguage("tl");
            });
        }

        loadDevotions();
    }

    // Expose functions if needed
    window.PublicDevotions = {
        reload: loadDevotions,
        setLanguage: setDevotionLanguage
    };

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            initializeDevotions
        );
    } else {
        initializeDevotions();
    }

})();
