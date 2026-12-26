const loadedStylesheets = new Map();

export async function loadStylesheets(group, stylesheets) {
    if (!group || !Array.isArray(stylesheets)) {
        throw new Error("Invalid stylesheet configuration.");
    }

    const promises = stylesheets.map(path => {
        const absolutePath = new URL(path, document.baseURI).href;
        const key = `${group}:${absolutePath}`;

        if (loadedStylesheets.has(key)) {
            return loadedStylesheets.get(key);
        }

        const promise = new Promise((resolve, reject) => {
            const link = document.createElement("link");

            link.rel = "stylesheet";
            link.href = absolutePath;
            link.dataset.stylesheetGroup = group;

            link.onload = resolve;

            link.onerror = () => {
                link.remove();
                loadedStylesheets.delete(key);

                reject(
                    new Error(`Unable to load stylesheet: ${path}`)
                );
            };

            document.head.appendChild(link);
        });

        loadedStylesheets.set(key, promise);

        return promise;
    });

    try {
        await Promise.all(promises);
    } catch (error) {
        unloadStylesheets(group);
        throw error;
    }
}

export function unloadStylesheets(group) {
    const links = document.querySelectorAll(
        `link[data-stylesheet-group="${group}"]`
    );

    links.forEach(link => link.remove());

    for (const key of loadedStylesheets.keys()) {
        if (key.startsWith(`${group}:`)) {
            loadedStylesheets.delete(key);
        }
    }
}