"use client";

import * as React from "react";
import { BellOff, BellRing } from "lucide-react";
import { deletePushSubscription, savePushSubscription } from "@/app/(app)/notifications/actions";
import { Button } from "@/components/ui/button";

type State =
  | "loading"
  | "unsupported"
  | "needs-install" // iPhone/iPad: push only works from the home screen app
  | "denied"
  | "off"
  | "on";

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function isIos() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || ("standalone" in navigator && navigator.standalone === true);
}

/** Turns push on or off for this browser. Each device is subscribed separately. */
export function PushToggle({ publicKey }: { publicKey: string | null }) {
  const [state, setState] = React.useState<State>("loading");
  const [message, setMessage] = React.useState<{ text: string; error: boolean } | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    async function detect() {
      const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      if (!supported) return isIos() && !isStandalone() ? "needs-install" : "unsupported";
      if (Notification.permission === "denied") return "denied";
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();
      return subscription ? "on" : "off";
    }
    detect()
      .then((s) => !cancelled && setState(s))
      .catch(() => !cancelled && setState("unsupported"));
    return () => {
      cancelled = true;
    };
  }, []);

  async function turnOn() {
    if (!publicKey) return;
    setBusy(true);
    setMessage(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return;
      }
      const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
      const result = await savePushSubscription(subscription.toJSON(), navigator.userAgent);
      if (result.status === "error") {
        await subscription.unsubscribe();
        setMessage({ text: result.message ?? "Could not turn on push.", error: true });
        return;
      }
      setState("on");
      setMessage({ text: result.message ?? "Push is on.", error: false });
    } catch {
      setMessage({ text: "Could not turn on push in this browser.", error: true });
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    setMessage(null);
    try {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await deletePushSubscription(subscription.endpoint);
        await subscription.unsubscribe();
      }
      setState("off");
      setMessage({ text: "Push is off for this device.", error: false });
    } catch {
      setMessage({ text: "Could not turn off push.", error: true });
    } finally {
      setBusy(false);
    }
  }

  if (!publicKey) {
    return <p className="text-sm text-muted-foreground">Push isn&apos;t set up on the server yet.</p>;
  }

  return (
    <div className="space-y-2">
      {state === "loading" ? (
        <p className="text-sm text-muted-foreground">Checking this browser…</p>
      ) : state === "unsupported" ? (
        <p className="text-sm text-muted-foreground">This browser doesn&apos;t support push notifications.</p>
      ) : state === "needs-install" ? (
        <p className="text-sm text-muted-foreground">
          On iPhone and iPad, push works from the home screen app: tap Share, then “Add to Home Screen”, open
          the portal from there and come back to this page.
        </p>
      ) : state === "denied" ? (
        <p className="text-sm text-muted-foreground">
          Notifications are blocked for this site. Allow them in the browser&apos;s site settings, then reload.
        </p>
      ) : state === "on" ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="inline-flex items-center gap-2 text-sm font-medium">
            <BellRing aria-hidden="true" className="size-4 text-primary" />
            On for this device
          </p>
          <Button variant="outline" onClick={turnOff} disabled={busy}>
            {busy ? "Turning off…" : "Turn Off"}
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
            <BellOff aria-hidden="true" className="size-4" />
            Off for this device
          </p>
          <Button onClick={turnOn} disabled={busy}>
            {busy ? "Turning on…" : "Turn On Push"}
          </Button>
        </div>
      )}
      <p aria-live="polite" className={message?.error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
        {message?.text}
      </p>
    </div>
  );
}
