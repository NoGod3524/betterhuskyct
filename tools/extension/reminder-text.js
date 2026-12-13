import { t } from "../../src/lib/i18n.ts";
import { zhCN } from "../../src/lib/i18n-zh.ts";

// Ship just these strings, without the web app's lazy locale loader.
const keys = ["settings.reminders", "settings.remindersBody", "reminders.off", "reminders.day",
  "reminders.short", "reminders.notificationTitle", "reminders.notificationBody"];
export const reminderText = {
  en: Object.fromEntries(keys.map((key) => [key, t("en", key)])),
  "zh-CN": Object.fromEntries(keys.map((key) => [key, zhCN[key]])),
};
