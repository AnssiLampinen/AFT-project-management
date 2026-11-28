import { after } from "next/server";
import { dispatchPendingPush } from "./dispatch";

/**
 * Call from a server action after a write that may have created notifications
 * (database triggers make them). Pushes go out after the response is sent.
 */
export function schedulePush() {
  after(async () => {
    try {
      await dispatchPendingPush();
    } catch (e) {
      console.error("Push dispatch failed", e);
    }
  });
}
