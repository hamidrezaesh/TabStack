
class Tabs {
    async getTabs() {
        const tabs = await browser.tabs.query({});

        return tabs
            .filter(tab =>
                tab.url &&
                /^https?:\/\//.test(tab.url) &&
                !tab.url.toLowerCase().includes("firefoxview")
            )
            .map(tab => ({
                title: tab.title || tab.url,
                url: tab.url
            }));
    }

    async restoreTabs(tabs) {
        const createdTabs = await Promise.all(
            tabs.map(tab =>
                browser.tabs.create({
                    url: tab.url,
                    active: false
                })
            )
        );

        if (createdTabs.length) {
            await browser.tabs.update(createdTabs[0].id, {
                active: true
            });
        }

        return createdTabs;
    }
}

class Storage {
    async getStacks() {
        const data = await browser.storage.local.get("stacks");
        return data.stacks || [];
    }

    async saveStacks(stacks) {
        await browser.storage.local.set({ stacks });
    }

    async deleteStack(id) {
        const stacks = await this.getStacks();
        await this.saveStacks(stacks.filter(stack => stack.id !== id));
    }

    async renameStack(id, name) {
        const stacks = await this.getStacks();
        const stack = stacks.find(stack => stack.id === id);

        if (!stack) return;

        stack.name = name;
        await this.saveStacks(stacks);
    }
}

class UI {
    constructor() {
        this.container = document.getElementById("stacks");
    }

    render(stacks) {
        this.container.innerHTML = "";

        if (!stacks.length) {
            const empty = document.createElement("p");
            empty.id = "empty-state";
            empty.textContent = "No stacks yet.";

            this.container.appendChild(empty);
            return;
        }

        stacks.forEach(stack => {
            const element = document.createElement("div");
            element.className = "stack";

            const header = document.createElement("div");
            header.className = "stack-header";

            const name = document.createElement("span");
            name.className = "stack-name";
            name.textContent = stack.name;

            const actions = document.createElement("div");
            actions.className = "stack-actions";

            const openAll = document.createElement("button");
            openAll.className = "stack-action";
            openAll.textContent = "Open All";

            openAll.addEventListener("click", async event => {
                event.stopPropagation();

                try {
                    await tabs.restoreTabs(stack.tabs);
                } catch (error) {
                    console.error("Failed to restore tabs:", error);
                    alert("Failed to open tabs. Check the console.");
                }
            });

            const rename = document.createElement("button");
            rename.className = "stack-action";
            rename.textContent = "Rename";

            rename.addEventListener("click", async event => {
                event.stopPropagation();

                const newName = prompt("New stack name:", stack.name);

                if (!newName || !newName.trim()) return;

                await storage.renameStack(stack.id, newName.trim());
                await refresh();
            });

            const remove = document.createElement("button");
            remove.className = "stack-action";
            remove.textContent = "Delete";

            remove.addEventListener("click", async event => {
                event.stopPropagation();

                await storage.deleteStack(stack.id);
                await refresh();
            });

            const tabsContainer = document.createElement("div");
            tabsContainer.className = "stack-tabs";

            const tabsInner = document.createElement("div");
            tabsInner.className = "stack-tabs-inner";

            stack.tabs.forEach(tab => {
                const tabElement = document.createElement("div");
                tabElement.className = "stack-tab";
                tabElement.textContent = tab.title;
                tabElement.title = tab.url;

                tabsInner.appendChild(tabElement);
            });

            tabsContainer.appendChild(tabsInner);

            actions.append(openAll, rename, remove);
            header.append(name, actions);
            element.append(header, tabsContainer);

            this.container.appendChild(element);
        });
    }
}

const tabs = new Tabs();
const storage = new Storage();
const ui = new UI();

async function refresh() {
    try {
        const stacks = await storage.getStacks();
        ui.render(stacks);
    } catch (error) {
        console.error("Failed to load stacks:", error);
    }
}

const addStackForm = document.getElementById("add-stack-form");
const stackNameInput = document.getElementById("stack-name-input");

addStackForm.addEventListener("submit", async event => {
    event.preventDefault();

    const name = stackNameInput.value.trim();

    if (!name) {
        stackNameInput.focus();
        return;
    }

    try {
        const currentTabs = await tabs.getTabs();

        if (!currentTabs.length) {
            alert("No tabs found.");
            return;
        }

        const stacks = await storage.getStacks();

        stacks.push({
            id: crypto.randomUUID(),
            name,
            tabs: currentTabs
        });

        await storage.saveStacks(stacks);

        console.log(`Saved "${name}" with ${currentTabs.length} tabs`);

        stackNameInput.value = "";

        await refresh();

        stackNameInput.focus();
    } catch (error) {
        console.error("Failed to save stack:", error);
        alert("Failed to save stack. Check the console.");
    }
});

refresh();
