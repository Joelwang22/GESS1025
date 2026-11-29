import { h } from "vue";
import { inBrowser } from "vitepress";
import DefaultTheme from "vitepress/theme";

import PlaceholderSettings from "./components/PlaceholderSettings.vue";
import ServiceReviewButton from "./components/ServiceReviewButton.vue";
import SidebarToggle from "./components/SidebarToggle.vue";
import SuidReviewButton from "./components/SuidReviewButton.vue";
import TaskDirectory from "./components/TaskDirectory.vue";
import TaskHeader from "./components/TaskHeader.vue";
import ToolsLauncher from "./components/ToolsLauncher.vue";
import { installCopy } from "./copy.js";
import { installPlaceholders } from "./placeholders.js";
import { installSidebarPorts } from "./sidebar-ports.js";
import { installSidebarScroll } from "./sidebar-scroll.js";

import "./tokens.css";
import "./components.css";
import "./custom.css";

export default {
  extends: DefaultTheme,
  Layout() {
    return h(DefaultTheme.Layout, null, {
      "nav-bar-content-before": () => [h(SidebarToggle), h(ToolsLauncher)],
      "nav-bar-content-after": () => h(PlaceholderSettings),
      "doc-before": () => h(TaskHeader),
    });
  },
  enhanceApp({ app, router }) {
    app.component("ServiceReviewButton", ServiceReviewButton);
    app.component("SuidReviewButton", SuidReviewButton);
    app.component("TaskDirectory", TaskDirectory);
    if (inBrowser) {
      installCopy();
      installPlaceholders(router);
      installSidebarScroll(router);
      installSidebarPorts();
    }
  },
};
