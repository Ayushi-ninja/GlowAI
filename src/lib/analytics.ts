import posthog from "posthog-js";

export const analytics = {
  track(event: string, properties?: Record<string, unknown>) {
    if (typeof window === "undefined") return;
    posthog.capture(event, properties);
  },
  identify(userId: string, traits?: Record<string, unknown>) {
    if (typeof window === "undefined") return;
    posthog.identify(userId, traits);
  },
  page(name: string) {
    if (typeof window === "undefined") return;
    posthog.capture("$pageview", { page: name });
  },
};

export const EVENTS = {
  QUIZ_STARTED: "quiz_started",
  QUIZ_COMPLETED: "quiz_completed",
  QUIZ_ABANDONED: "quiz_abandoned",
  ROUTINE_GENERATED: "routine_generated",
  ROUTINE_SAVED: "routine_saved",
  PRODUCT_LINK_CLICKED: "product_link_clicked",
  SCANNER_USED: "scanner_used",
  SCANNER_LIMIT_REACHED: "scanner_limit_reached",
  PRO_UPGRADE_CLICKED: "pro_upgrade_clicked",
  PRO_PURCHASE_COMPLETED: "pro_purchase_completed",
  POST_CREATED: "post_created",
  POST_LIKED: "post_liked",
  COMMENT_ADDED: "comment_added",
  SERA_CHAT_OPENED: "sera_chat_opened",
  SERA_MESSAGE_SENT: "sera_message_sent",
};
